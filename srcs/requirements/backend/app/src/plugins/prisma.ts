// ./plugins/prisma.ts

import fp from "fastify-plugin";
import { PrismaClient, User, Message, Participant, Room, FriendshipRequest, Friend, Blocked, PasswordResetToken } from "@prisma/client";
import { FastifyInstance } from "fastify";
import * as Types from "../types/types.js"; // TypeScript types
import { RedisClientType } from "redis"; // for Redis cache

// Function to get full export data for a user
async function getFullExportData(this: Types.ExtendedPrismaClient, userId: number): Promise<Types.FullExportData> {

  const participantRooms: { roomId: number }[] = await this.participant.findMany({
    where: { userId: userId },
    select: { roomId: true }
  });
  const roomIds: number[] = participantRooms.map((participant: { roomId: number }) => participant.roomId);

  var [profile, messages, friends, friendshipRequests, blocked] = await Promise.all([
    this.user.findUnique({ where: { id: userId } }),
    this.message.findMany({
      where: { roomId: { in: roomIds } },
      select: {
        createdAt: true,
        content: true,
        roomId: true,
        sender: { select: { id: true, username: true } },
        room: {
          select: {
            topic: true,
            isPrivate: true,
            participants: {
              select: {
                user: { select: { id: true, username: true } },
                joinedAt: true,
                leftAt: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: "asc" }
    }),
    this.friend.findMany({
      where: { OR: [{ userId }, { friendId: userId }] }
    }),
    this.friendshipRequest.findMany({
      where: { OR: [{ senderId: userId }, { receiverId: userId }] }
    }),
    this.blocked.findMany({ where: { userId } })
  ]);

  // do not expose real usernames of other users for privacy reasons
  const filteredMessages: Types.ExportedMessageRaw[] = messages.filter((msg: Types.ExportedMessageRaw) => {
    // Check if the user was a participant of the room at the time of the message
    const participant: Types.ExportedParticipantWithUser | undefined = msg.room.participants.find((p: Types.ExportedParticipantWithUser) => p.user.id === userId);
    if (!participant)
        return false;
    // Check that the message is within the participant's presence period
    const joined: Date = new Date(participant.joinedAt);
    const left: Date = participant.leftAt ? new Date(participant.leftAt) : new Date("9999-12-31"); // If leftAt is null, consider the user still in the room
    const created: Date = new Date(msg.createdAt);
    return created >= joined && created <= left;
  });

  const formattedMessages: Types.FormattedMessage[] = filteredMessages.map((msg: Types.ExportedMessageRaw) => {
    let receiverId: number | null = null;
    let receiverUsername: string | null = null;

    if (msg.room.isPrivate) {
      // For private rooms, find the other participant to determine the receiver
      for (const p of msg.room.participants) {
        if (msg.sender.id === userId && p.user.id !== userId) {
          receiverId = p.user.id;
          receiverUsername = p.user.username;
          break;
        } else if (msg.sender.id !== userId && p.user.id === userId) {
          receiverId = p.user.id;
          receiverUsername = p.user.username;
          break;
        }
      }
    }

    return {
      "isPrivate": msg.room.isPrivate,
      "senderId": msg.sender.id,
      "senderUsername": msg.sender.username,
      "receiverId/roomId": !msg.room.isPrivate ? msg.roomId : receiverId,
      "receiverUsername/topic": !msg.room.isPrivate ? msg.room.topic : receiverUsername,
      "content": msg.content,
      "createdAt": msg.createdAt
    };

  });

  const sortedMessages: Types.FormattedMessage[] = formattedMessages.sort((a: Types.FormattedMessage, b: Types.FormattedMessage) => {
    if (a["receiverId/roomId"] === b["receiverId/roomId"]) {
      // If same room, sort by date
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    // Otherwise sort by roomId
    return (a["receiverId/roomId"] ?? 0) - (b["receiverId/roomId"] ?? 0);
  });

  return { profile, messages: sortedMessages, friends, friendshipRequests, blocked } as Types.FullExportData;
}

// let typescript infer the type because of extended type of prisma client
export async function getPrismaWithExtension(app: FastifyInstance): Promise<any> {
  const cacheClient: RedisClientType = app.redis;

  const MODEL_TTLS: Record<string, number> = {
    // 🔥 Hot path
    Message: 20,             // (10–30) Very frequent    
    // 👤 Stable-ish
    User: 1200,              // 20 min (profile/username/avatar rarely change)    
    Room: 900,               // 15 min (topic/name rarely, but lastActivity sometimes)    
    // 🧩 Membership / UI lists
    Participant: 300,        // 5 min (join/leave not every second)    
    Friend: 900,             // 15 min (relations not frequent)    
    Blocked: 900,            // 15 min (blocks not frequent)    
    // 📨 Friend requests / invitations
    FriendshipRequest: 120,  // 2 min (status can change “quickly”, but not continuously)    
    // 🔐 Security
    PasswordResetToken: 60,  // 1 min (often unnecessary to hide; sensitive data)
  };


  // -------- helpers --------
  const isNum: (v: any) => v is number = (v: any): v is number => typeof v === "number" && Number.isFinite(v);

  function uniq(arr: string[]) {
    return [...new Set(arr)];
  }

  /**
   * Compute a *read* version key from model/args.
   * If we can scope to user/room, do it; otherwise fallback to model-wide.
   */
  function getReadVersionKey(model: string, operation: string, args: any): string {
    // NOTE: operation is kept in signature in case you want different scoping per op later.

    // USER profile (findUnique where id)
    if (model === "User") {
      const id: number | undefined = args?.where?.id;
      const email: string | undefined = args?.where?.email;
      const username: string | undefined = args?.where?.username;
      if (isNum(id))
        return `v:user:${id}:profile`;
      else if (email) // if you often read by email, you can maintain a mapping key like v:user:email:{email} => userId and use it here for better cache hit ratio
        return `v:user:email:${email}`;
      else if (username) // if you often read by username, you can maintain a mapping key like v:user:username:{username} => userId and use it here for better cache hit ratio
        return `v:user:username:${username}`;
      return `v:model:User`;
    }

    // ROOM meta (findUnique where id)
    if (model === "Room") {
      const id: number | undefined = args?.where?.id;
      if (isNum(id))
        return `v:room:${id}:meta`;
      return `v:model:Room`;
    }

    // MESSAGES: usually scoped by roomId
    if (model === "Message") {
      const roomId: number | undefined =
        args?.where?.roomId ??
        args?.where?.roomId?.equals ?? // in case you use Prisma filters
        args?.where?.AND?.find?.((x: any) => isNum(x?.roomId))?.roomId;

      if (isNum(roomId))
        return `v:room:${roomId}:messages`;
      return `v:model:Message`;
    }

    // PARTICIPANT lists are often needed per room or per user
    if (model === "Participant") {
      const roomId: number | undefined =
        args?.where?.roomId ??
        args?.where?.roomId?.equals ??
        args?.where?.userId_roomId?.roomId;

      const userId: number | undefined =
        args?.where?.userId ??
        args?.where?.userId?.equals ??
        args?.where?.userId_roomId?.userId;

      if (isNum(roomId))
        return `v:room:${roomId}:participants`;
      if (isNum(userId))
        return `v:user:${userId}:rooms`;
      return `v:model:Participant`;
    }

    // FRIEND list scoped by user (reads typically are "my friends" / "their friends")
    if (model === "Friend") {
      const userId: number | undefined = args?.where?.userId ?? args?.where?.friendId;
      if (isNum(userId))
        return `v:user:${userId}:friends`;
      return `v:model:Friend`;
    }

    // BLOCKED list scoped by user
    if (model === "Blocked") {
      const userId: number | undefined = args?.where?.userId ?? args?.where?.blockedId;
      if (isNum(userId))
        return `v:user:${userId}:blocked`;
      return `v:model:Blocked`;
    }

    if (model === "FriendshipRequest") {
      const senderId: number | undefined = args?.where?.senderId;
      const receiverId: number | undefined = args?.where?.receiverId;
      if (isNum(senderId))
        return `v:user:${senderId}:friendshipRequests`;
      else if (isNum(receiverId))
        return `v:user:${receiverId}:friendshipRequests`;
      return `v:model:FriendshipRequest`;
    }

    if (model === "PasswordResetToken") {
      const userId: number | undefined = args?.where?.userId;
      const token: string | undefined = args?.where?.token;
      if (isNum(userId))
        return `v:user:${userId}:resetTokens`;
      if (token)
        return `v:passwordResetToken:${token}`;
      return `v:model:PasswordResetToken`;
    }

    // Default fallback: model-wide versioning
    return `v:model:${model}`;
  }

  /**
   * Compute *write* version keys impacted by a write operation.
   * We may return multiple keys (e.g. Friend affects both users).
   */
  function getWriteVersionKeys(model: string, operation: string, args: any, result: any): string[] {
    const keys: string[] = [];

    if (model === "User") {
      const id: number | undefined = result?.id ?? args?.where?.id;
      const email: string | undefined = result?.email ?? args?.where?.email;
      const username: string | undefined = result?.username ?? args?.where?.username;
      if (isNum(id))
        keys.push(`v:user:${id}:profile`);
      if (email)
        keys.push(`v:user:email:${email}`);
      if (username)
        keys.push(`v:user:username:${username}`);
      keys.push(`v:model:User`);
      return keys;
    }

    if (model === "Room") {
      const id: number | undefined = result?.id ?? args?.where?.id;
      if (isNum(id))
        keys.push(`v:room:${id}:meta`);
      keys.push(`v:model:Room`);
      return keys;
    }

    if (model === "Message") {
      // Invalidate messages cache for the impacted rooms
      const data: any =
        operation === "createMany"
          ? args.data
          : ["create", "update", "updateMany", "upsert"].includes(operation) && args?.data
            ? [args.data]
            : ["delete", "deleteMany"].includes(operation) && args?.where
              ? [args.where]
              : [];

      const dataArray: any[] = Array.isArray(data) ? data : [data];
      const roomIds: number[] = [...new Set(dataArray.filter(Boolean).map((m: any) => m?.roomId).filter(isNum))];

      if (roomIds.length)
        roomIds.forEach((rid) => keys.push(`v:room:${rid}:messages`));
      keys.push(`v:model:Message`);

      return keys;
    }

    if (model === "Participant") {
      // Affect both:
      // - user rooms list
      // - room participants list
      let userId: number | undefined;
      let roomId: number | undefined;

      if (args?.where?.userId_roomId) {
        userId = args.where.userId_roomId.userId;
        roomId = args.where.userId_roomId.roomId;
      } else if (args?.where) {
        if (isNum(args.where.userId))
          userId = args.where.userId;
        if (isNum(args.where.roomId))
          roomId = args.where.roomId;
      }

      // For create/update/upsert, data may carry IDs
      if ((!userId || !roomId) && args?.data) {
        const arr: any[] = Array.isArray(args.data) ? args.data : [args.data];
        for (const e of arr) {
          if (!userId && isNum(e?.userId))
            userId = e.userId;
          if (!roomId && isNum(e?.roomId))
            roomId = e.roomId;
        }
      }

      // Fallback to result if it carries ids
      if ((!userId || !roomId) && result) {
        if (!userId && isNum(result?.userId))
          userId = result.userId;
        if (!roomId && isNum(result?.roomId))
          roomId = result.roomId;
      }

      if (isNum(userId))
        keys.push(`v:user:${userId}:rooms`);
      if (isNum(roomId))
        keys.push(`v:room:${roomId}:participants`);

      keys.push(`v:model:Participant`);
      return keys;
    }

    if (model === "Friend") {
      // Friend affects both sides
      const entries: any[] = Array.isArray(result) ? result : [result ?? args?.data ?? args?.create ?? args?.where];
      for (const e of entries) {
        const a: number | undefined = e?.userId;
        const b: number | undefined = e?.friendId;
        if (isNum(a))
          keys.push(`v:user:${a}:friends`);
        if (isNum(b))
          keys.push(`v:user:${b}:friends`);
      }
      keys.push(`v:model:Friend`);
      return keys;
    }

    if (model === "Blocked") {
      const entries: any[] = Array.isArray(result) ? result : [result ?? args?.data ?? args?.create ?? args?.where];
      for (const e of entries) {
        const a: number | undefined = e?.userId;
        const b: number | undefined = e?.blockedId;
        if (isNum(a))
          keys.push(`v:user:${a}:blocked`);
        // optionnel: si tu as une vue "blockedBy" par user
        if (isNum(b))
          keys.push(`v:user:${b}:blockedBy`);
      }
      keys.push(`v:model:Blocked`);
      return keys;
    }

    if (model === "FriendshipRequest") {
      const entries: any[] = Array.isArray(result) ? result : [result ?? args?.data ?? args?.create ?? args?.where];
      for (const e of entries) {
        let senderId: number | undefined = e?.senderId;
        let receiverId: number | undefined = e?.receiverId;
        // Composite key extraction
        if (e?.userId_friendId) {
          senderId = e.userId_friendId.userId ?? senderId;
          receiverId = e.userId_friendId.friendId ?? receiverId;
        }
        if (isNum(senderId)) {
          keys.push(`v:user:${senderId}:friendshipRequests`);
          keys.push(`v:user:${senderId}:friends`);
        }
        if (isNum(receiverId)) {
          keys.push(`v:user:${receiverId}:friendshipRequests`);
          keys.push(`v:user:${receiverId}:friends`);
        }
      } 
      keys.push(`v:model:FriendshipRequest`);
      return keys;
    }

    if (model === "PasswordResetToken") {
      const userId: number | undefined = result?.userId ?? args?.where?.userId;
      const token: string | undefined = result?.token ?? args?.where?.token;
      if (isNum(userId))
        keys.push(`v:user:${userId}:resetTokens`);
      if (token)
        keys.push(`v:passwordResetToken:${token}`);
      keys.push(`v:model:PasswordResetToken`);
      return keys;
    }

    // Default: model-wide
    keys.push(`v:model:${model}`);
    return keys;
  }

   // -------- extension --------
  const prisma = new PrismaClient().$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }: {
          model: string;
          operation: string;
          args: any;
          query: (args: any) => Promise<any>;
        }) {

          // --- 1) READ LOGIC (CACHE) ---
          if (["findUnique", "findFirst", "findMany"].includes(operation)) {
            // Add as any in args query for ttl to prevent typreScript error
            const customTTL: number | null = (args as any).ttl || null;
            delete (args as any).ttl;

            const versionKey: string = getReadVersionKey(model, operation, args);
            const version: string = (await cacheClient.get(versionKey)) || "0";

            const cacheKey: string = `v${version}:${model}:${operation}:${JSON.stringify(args)}`;

            const cached: string | null = await cacheClient.get(cacheKey);
            if (cached && cached !== "null") {
              return JSON.parse(cached);
            }

            const result: any = await query(args);
            const ttl: number = customTTL || MODEL_TTLS[model] || 60;
            await cacheClient.setEx(cacheKey, ttl, JSON.stringify(result));

            return result;
          }

          // --- 2) WRITE LOGIC (INVALIDATION) ---
          const result: any = await query(args);

          if (["create", "update", "upsert", "delete", "createMany", "updateMany", "deleteMany"].includes(operation)) {
            // (A) Scope versioning: invalidate only impacted scopes
            const vkeys: string[] = uniq(getWriteVersionKeys(model, operation, args, result));
            // incr each version key
            for (const key of vkeys) {
              await cacheClient.incr(key);
            }
          }
          return result;
        }
      }
    }
  });
 
  return new PrismaClient();
  // return prisma;
}

// Prisma plugin to attach Prisma Client to Fastify instance
const prismaPlugin = async (app: FastifyInstance): Promise<void> => {
  // const prisma: PrismaClient = new PrismaClient();
  const prisma: Types.ExtendedPrismaClient = await getPrismaWithExtension(app);

  // Add the custom method to the instance
  (prisma as any).getFullExportData = getFullExportData.bind(prisma);

  // Expose Prisma Client via Fastify instance
  app.decorate("prisma", prisma);

  // Disconnect Prisma Client on app close
  app.addHook("onClose", async (instance: FastifyInstance) => {
    await prisma.$disconnect();
  });
};

export default fp(prismaPlugin);
