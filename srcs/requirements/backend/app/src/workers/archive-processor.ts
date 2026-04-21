import { FastifyInstance } from "fastify";
import { Prisma } from "@prisma/client";
import { createClient, RedisClientType } from "redis";
import * as Types from "../types/types.js"; // TypeScript types

/**
 * Helper function to update lastActivityId
 * and reset unreadCount for a batch of messages/activity updates
 */
async function updateLastActivity(transaction: Prisma.TransactionClient, data: Types.LastActivity[]): Promise<void> {
  // OPTIMISATION:  Update lastActivityId and reset unreadCount in batch instead of one by one
  // 1. Group by userId-roomId to keep only the last message/activity for each participant
  const lastActivity = new Map<string, { userId: number, roomId: number, lastActivityId: string }>();
  for (const m of data) {
    const lastActivityId: string = ("id" in m) ? m.id : m.lastActivityId; // m.id for messages, m.lastActivityId for activity updates
    const userId: number = ("senderId" in m) ? m.senderId : m.userId; // m.senderId for messages, m.userId for activity updates
    const key: string = `${userId}-${m.roomId}`;
    // For each participant (userId-roomId), keep only the most recent message/activity based on the last message ID (lastMessage.id of the room).
    // The key is designed so that the last processed value for a given user-room pair will represent the most recent state
    lastActivity.set(key, { userId: userId, roomId: m.roomId, lastActivityId: lastActivityId });
  }

  // 2. Execute batch updates for each participant
  for (const a of lastActivity.values()) {
    await transaction.participant.update({
      where: { userId_roomId: { userId: a.userId, roomId: a.roomId } },
      data: {
        lastActivityId: a.lastActivityId,
        unreadCount: 0
      }
    });
  }
}

/**
 * The archive worker consumes events from the Stream to
 * persist data in SQLite (Prisma)
 */
async function startArchiveProcessor(app: FastifyInstance): Promise<void> {
  const MAX_RETRIES = 5; // Try Limit
  const STREAM_KEY = "chat:archive";
  const GROUP_NAME = "archive_processor";
  const CONSUMER_ID = `archive_worker_${process.pid}`;

  const redisOptions: { url: string } = {
    url: `redis://:${process.env.REDIS_PASSWORD}@redis:6379`
  };
  const streamClient: RedisClientType = createClient(redisOptions);

  // ---- FAIL FAST RUNTIME ----
  const die = (reason: string, error?: any) => {
    app.log.error({ error }, `[FAIL-FAST] Redis ${reason}`);
    process.exit(1);
  };

  streamClient.on("error", (error: any) => die("error", error));
  streamClient.on("end", () => die("connection ended"));

  // ---- FAIL FAST BOOT ----
  try {
    await streamClient.connect();
    await streamClient.ping(); // 🔑 proof that Redis is actually usable
  } catch (error: any) {
    app.log.error({ error }, `[BOOT FAIL] Redis not reachable`);
    try {
      await streamClient.disconnect();
    } catch {}
    throw error; // ⛔ Fastify does NOT start
  }

  // Create Consumer Group if not exists
  try {
    await streamClient.xGroupCreate(STREAM_KEY, GROUP_NAME, "0", { MKSTREAM: true });
  } catch (error: any) {}

  let currentId = "0";

  while (true) {
    try {
      type StreamXReadGroup =
        Array<{
          name: string; // nom du stream, ex: "chat:archive"
          messages: Array<{
            id: string; // ID du message dans le stream
            message: Record<string, string>; // données du message (clé/valeur, valeurs en string)
          }>;
        }>;

      // 1. Read messages
      const data: StreamXReadGroup | null = await streamClient.xReadGroup(
        GROUP_NAME, CONSUMER_ID,
        { key: STREAM_KEY, id: currentId },
        { COUNT: 10, BLOCK: currentId === ">" ? 5000 : 0 }
      );

      if (!data || data.length === 0 || data[0].messages.length === 0) {
        if (currentId === "0")
          currentId = ">";
        continue;
      }

      // 2. GET NUMBER OF ATTEMPTS via XPENDING
      // Retrieve info for the messages we just read
      const messageIds = data[0].messages.map((m: { id: string }) => m.id);

      // Map XpendingRangeInfo to PendingMessageInfo for compatibility
      // const pendingRaw: Types.XpendingRangeInfo[] = await streamClient.xPendingRange(
      const pendingInfo: Types.XpendingRangeInfo[] = await streamClient.xPendingRange(
        STREAM_KEY, GROUP_NAME,
        messageIds[0],
        messageIds[messageIds.length - 1],
        messageIds.length
      );
      // const pendingInfo: Types.PendingMessageInfo[] = pendingRaw.map((p: Types.XpendingRangeInfo) => ({
      //   id: p.id,
      //   consumer: p.consumer,
      //   idle: p.millisecondsSinceLastDelivery,
      //   deliveryCount: p.deliveriesCounter
      // }));

      const messagesToInsert: Types.MessagesToInsert[] = [];
      const lastActivityToUpdate: Types.LastActivityToUpdate[] = [];
      const idsToAck: string[] = [];
      const idsToDiscard: string[] = [];

      for (const stream of data) {
        for (const msg of stream.messages) {
          // Find the number of attempts for this specific message
          const info: Types.XpendingRangeInfo | undefined = pendingInfo.find((p: Types.XpendingRangeInfo) => p.id === msg.id);
          const deliveriesCounter: number = info ? info.deliveriesCounter : 1;

          if (deliveriesCounter > MAX_RETRIES) {
            idsToDiscard.push(msg.id);
            continue; // Do not add it to DB processing
          }

          try {
            const { type, payload } = msg.message;
            
            if (type === "NEW_MESSAGE") {
              const parsed: Types.MessagePayload = JSON.parse(payload);
              messagesToInsert.push({
                id: msg.id, // Use the Redis Stream ID as the message ID in the database for ordering
                content: parsed.content,
                roomId: Number(parsed.roomId),
                senderId: Number(parsed.senderId),
                createdAt: new Date(parsed.createdAt)
              });
            }
            if (type === "LAST_ACTIVITY") {
              const parsed: Types.ActivityPayload = JSON.parse(payload);
              lastActivityToUpdate.push({
                userId: Number(parsed.userId),
                roomId: Number(parsed.roomId),
                lastActivityId: parsed.lastActivityId
              });
            }
            idsToAck.push(msg.id);
          } catch (error: any) {
            idsToDiscard.push(msg.id); // Corrupted JSON
          }
        }
      }

      // 3. DB Processing
      if (idsToAck.length > 0) {
        // app.log.info(`Processing ${messagesToInsert.length} messages from stream...`);
        await app.prisma.$transaction(async (transaction: Prisma.TransactionClient) => {
          if (messagesToInsert.length > 0) {
            // Insert messages batch (skip duplicates)
            await transaction.message.createMany({
              data: messagesToInsert
            });
            // Group roomId by senderId
            const roomsBySender = new Map<number, Set<number>>();
            for (const m of messagesToInsert) {
              if (!roomsBySender.has(m.senderId)) {
                roomsBySender.set(m.senderId, new Set());
              }
              roomsBySender.get(m.senderId)!.add(m.roomId);
            }
            // For each senderId, increment unreadCount for the other participants
            for (const [senderId, roomSet] of roomsBySender.entries()) {
              await transaction.participant.updateMany({
                where: {
                  roomId: { in: [...roomSet] },
                  NOT: { userId: senderId }
                },
                data: {
                  // Set lastActivityId to the most recent message ID for the room
                  lastActivityId: messagesToInsert[messagesToInsert.length - 1].id,
                  unreadCount: { increment: 1 }
                }
              });
            }
            await updateLastActivity(transaction, messagesToInsert);
          }
          if (lastActivityToUpdate.length > 0) {
            await updateLastActivity(transaction, lastActivityToUpdate);
          }
        });
      }

      // 4. Cleanup: ACK successful AND abandoned messages
      const totalToAck: string[] = [...idsToAck, ...idsToDiscard];
      if (totalToAck.length > 0) {
        await streamClient.xAck(STREAM_KEY, GROUP_NAME, totalToAck);
        await streamClient.xDel(STREAM_KEY, totalToAck);
      }
      
    } catch (error: any) {
      app.log.error(error, `Error, retrying next round`);
      currentId = "0";
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
}

export default startArchiveProcessor;