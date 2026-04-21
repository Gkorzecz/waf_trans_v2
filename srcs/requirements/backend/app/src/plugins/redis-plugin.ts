// ./plugins/redis-plugin.ts

import fp from "fastify-plugin";
import { createClient, RedisClientType } from "redis";
import { FastifyInstance, FastifyPluginAsync } from "fastify";
import * as Types from "../types/types.js"; // TypeScript types

export class StreamService {
  private redis: RedisClientType;
  private maxLen: number;

  constructor(redisClient: RedisClientType) {
    this.redis = redisClient;
    this.maxLen = 100; // Keep a maximum of 100 messages in the Stream
  }

  /**
   * Read messages from Redis Stream
   *
   * @param {number} roomId - ID of the room whose messages to read.
   * @param {number} count - Number of messages to return.
   * @returns {Promise<Array>} - Normalized messages with their fields.
   */
  getLatestMessages = async (roomId: number, count: number = 101): Promise<Array<any>> => {
    const roomStream = `room:${roomId}:stream`;

    // Use xRevRange for read from end from the most recent to the oldest,
    // with COUNT to limit results
    const redisResult: Types.RedisStreamEntry[] = await this.redis.xRevRange(
      roomStream,
      '+', // '+' signify the highest ID (most recent)
      '-', // '-' signify the lowest ID (oldest)
      { COUNT: count }
    );

    if (!redisResult || redisResult.length === 0)
      return [];
    const messages: Types.RedisStreamEntry[] = redisResult;

    const normalized: Types.RedisMessage[] = (await this.normalizeRedisMessages(messages)); //.reverse(); // Reverse to return from oldest to most recent

    return normalized;
  };

  /**
   * Normalize Redis Stream messages
   *
   * @param {Array} messages - Raw messages from the Stream.
   * @returns {Array} - List of messages with ID and data.
   */
  normalizeRedisMessages = async (messages: Types.RedisStreamEntry[]): Promise<Types.RedisMessage[]> => {
    return await Promise.all(
      messages.map(async (data: Types.RedisStreamEntry) => {
        const profile: { username?: string; avatarUrl?: string } = await this.redis.hGetAll(`user:${data.message.senderId}:profile`);
        return {
          id: data.message.id, // Unique identifier redis id (e.g., '1771401811671-0')
          roomId: parseInt(data.message.roomId), // Convert roomId back to an integer for routes /chat/init, /room/messages
          senderId: parseInt(data.message.senderId), // Convert senderId back to an integer for routes /chat/init, /room/messages
          content: data.message.content,
          createdAt: new Date(parseInt(data.message.createdAt)), // Convert ISO string back to Date object for routes /chat/init, /room/messages
          username: profile.username || "Unknown", // Fallback to "Unknown" if username is not found
          avatarUrl: profile.avatarUrl || "default.png", // Fallback to default avatar if not found
          isPrivate: data.message.isPrivate === 'true' // Convert string back to boolean for routes /chat/init, /room/messages
        };
      })
    );
  };

  /**
   * Update user profile in Redis Hash
   * @param {Object} user - User profile data to store in Redis Hash.
   * @returns {Promise<void>}
   */
  updateUserProfile = async (user: Types.UserProfile): Promise<void> => {
    const { id, username, email, twoFA, apiKey, avatarUrl }: Types.UserProfile = user;

    // Store the user profile in Redis Hash for quick access
    await this.redis.hSet(`user:${id}:profile`, {
      id: id.toString(),
      username: username,
      email: email,
      twoFA: twoFA ? "true" : "false",
      apiKey: (apiKey ? apiKey : "").toString(),
      avatarUrl: avatarUrl
    });
  };

  /**
   * Add a message to the Redis Stream
   *
   * @param {Object} data - Data to add to the Stream (field/value).
   * @returns {Promise<Object>} - Message added with ID.
   */
  addMessage = async (data: Record<string, any>): Promise<void> => {
    // Create the message payload with a unique id
    const json: string = JSON.stringify({ roomId: data.roomId, senderId: data.senderId, content: data.content, createdAt: data.createdAt, isPrivate: data.isPrivate });
    const roomStream: string = `room:${data.roomId}:stream`;

    // 1. Store message in redis chat archive stream to record in sqlite
    // The ID (data.id) must be a Redis-based id or a timestamp-sequence ID like '1771401811671-0'
    data.id = await this.redis.xAdd(
      "chat:archive",
      "*",
      {
        "type": "NEW_MESSAGE",
        "userId": data.senderId.toString(),
        "roomId": data.roomId.toString(),
        "payload": json
      }
    );

    // Use MULTI/EXEC to ensure atomicity
    const multi = this.redis.multi();

    // 2. Add the message to the room's specific stream
    // The ID (data.id) must be a Redis-based id or a timestamp-sequence ID like '1771401811671-0'
    // Pass only string values to the stream message
    multi.xAdd(roomStream, data.id, {
      id: data.id,
      roomId: data.roomId.toString(),
      senderId: data.senderId.toString(),
      content: data.content,
      createdAt: data.createdAt.toString(),
      isPrivate: data.isPrivate.toString()
    });

    // 3. Trim the room's stream to maintain its size
    // Use the modern, explicit syntax for xTrim to avoid argument parsing issues.
    multi.xTrim(roomStream, 'MAXLEN', this.maxLen, {
      strategyModifier: '~'
    });

    await multi.exec();
  };


  /**
   * Update last activity in the Redis Stream
   * @param {Object} data - Data to add to the Stream (field/value).
   * @returns {Promise<void>}
   */
  updateLastActivity = async (data: Record<string, any>): Promise<void> => {
    // Create the message payload with a unique id
    const json: string = JSON.stringify({ userId: data.userId, roomId: data.roomId, lastActivityId: data.lastActivityId });

    // 1. Store message in redis chat archive stream to record in sqlite
    await this.redis.xAdd(
      "chat:archive",
      "*",
      {
        "type": "LAST_ACTIVITY",
        "userId": data.userId.toString(),
        "roomId": data.roomId.toString(),
        "payload": json
      }
    );
  };
}

const redisPlugin: FastifyPluginAsync<Types.RedisPluginOpts> = async (
  app: FastifyInstance,
  options: Types.RedisPluginOpts
): Promise<void> => {
  const client: RedisClientType = createClient(options);

  // Create the StreamService instance and inject the Redis client
  const redisStream: StreamService = new StreamService(client);

  // ---- FAIL FAST RUNTIME ----
  const die = (reason: string, error?: any) => {
    app.log.error({ error }, `[FAIL-FAST] Redis ${reason}`);
    process.exit(1);
  };

  client.on("error", (error: any) => die("error", error));
  client.on("end", () => die("connection ended"));

  // ---- FAIL FAST BOOT ----
  try {
    await client.connect();
    await client.ping(); // 🔑 proof that Redis is actually usable
  } catch (error: any) {
    app.log.error({ error }, `[BOOT FAIL] Redis not reachable`);
    try {
      await client.disconnect();
    } catch {}
    throw error; // ⛔ Fastify does NOT start
  }

  // Inject the modified client into the application
  app.decorate("redis", client);

  // Inject the StreamService instance into the application
  app.decorate("redisStream", redisStream);


  // Clean up on shutdown
  app.addHook("onClose", async () => {
    try {
      await client.disconnect();
    } catch {}
  });
};

export default fp(redisPlugin);
