// ./services/manage-session.ts

import { FastifyInstance } from "fastify";
import jwt from "jsonwebtoken";


export const createSession = async (app: FastifyInstance,
                                    userId: number
                                   ): Promise<string> => {

  // Use a strong secret in production
  const JWT_SECRET: string = process.env.JWT_SECRET!;

  // 1. After authenticating the user:
  const token: string = jwt.sign({ userId: userId }, JWT_SECRET, { expiresIn: '7d' });

  // 2. Load the session from Redis
  const key: string = `session:${token}`;

  // 3 . Created in redis
  await app.redis.hSet(key, {
    userId: userId.toString(), // No need to crypt userId Redis is not exposed
    lastActivity: Date.now().toString() // Current timestamp
  });

  // 4. Automatic expiration after 24 hours of inactivity
  await app.redis.expire(key, 7 * 24 * 60 * 60); // 24 hours expiration cleanup keys in Redis

  // 5. Return the session ID
  return token;
};

export const updateSession = async (app: FastifyInstance,
                                    token: string | undefined
                                   ): Promise<void> => {
  if (!token)
    return;
  // 1. Load the session from Redis
  const key: string = `session:${token}`;
  // 2 . Update in redis
  await app.redis.hSet(key, "lastActivity", Date.now().toString()); // Current timestamp
  // 3. Automatic expiration after 10 minutes of inactivity
  await app.redis.expire(key, 7 * 24 * 60 * 60); // 24 hours expiration cleanup keys in Redis
};

export const deleteSession = async (app: FastifyInstance,
                                     token: string | undefined
                                    ): Promise<void> => {
  if (!token)
    return;
  // 1. Load the session from Redis
  const key: string = `session:${token}`;
  // 2 . Delete in redis
  await app.redis.del(key);
};