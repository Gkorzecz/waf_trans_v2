// ./services/cleanup.ts

import cron from "node-cron";
import { PrismaClient } from "@prisma/client";
import { FastifyInstance } from "fastify";

// Cleanup job to delete unvalidated users older than 12 hours
export async function cleanupExpiredSessions(app: FastifyInstance): Promise<void> {
  //remove expired sessions from Redis
  const keys: string[] = await app.redis.keys("session:*");
  const now: number = Date.now();
  for (const key of keys) {
    // app.log.info(`Checking session ${key} for expiration...`);
    const data: Record<string, string> = await app.redis.hGetAll(key);
    // app.log.info(data, `Session data for ${key}`);
    if (data && data.lastActivity) {
      const last: number = Number(data.lastActivity);
      if (now - last > (24 * 60 * 60 * 1000) - (1 * 60 * 1000)) { // 24 hours minus 1 minute buffer
        await app.redis.del(key);
        app.log.info(`Cleanup: Expired session ${key} deleted.`);
      }
    }
  }
}

// Initialize Prisma Client
const prisma: PrismaClient = new PrismaClient();
// Cleanup job to delete unvalidated users older than 12 hours
export async function setupCleanupJob(app: FastifyInstance) {
  // Schedule the cleanup job to run every hour
  cron.schedule("0 * * * *", async (): Promise<void> => {
    await prisma.user.deleteMany({
      where: {
        validated: false,
        createdAt: { lt: new Date(Date.now() - 12 * 60 * 60 * 1000) }
      }
    });
    app.log.info("Cleanup: Unvalidated users deleted.");
  });

  cron.schedule("0 1 * * *", async (): Promise<void> => {
    // Remove empty rooms that have no participants and were created more than 60 days ago
    await prisma.room.deleteMany({
      where: {
        isEmpty: true,
        participants: {
          every: {
            leftAt: { lt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) }
          }
        }
      }
    });
    app.log.info("Cleanup: Remove empty rooms.");
  });

  // remove expired sessions from Redis
  // cleanupExpiredSessions(app).catch((error: any) => {
  //   app.log.error(error, `Error during initial session cleanup`);
  // });
}