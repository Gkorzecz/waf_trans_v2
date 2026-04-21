// ./fastify.d.ts

import "fastify";
import { PrismaClient } from "@prisma/client";
import * as Types from "../types/types.js"; // TypeScript types
import type { RedisClientType } from "redis"; // adjust if you use a different redis client
import { Server } from "socket.io";
import { Socket } from "socket.io";
import { ExtendedPrismaClient } from "../plugins/prisma"; // Import type from prisma file


declare module "fastify" {
  interface FastifyInstance {
    // prisma: PrismaClient;
    prisma: ExtendedPrismaClient & {
      getFullExportData(userId: number): Promise<Types.FullExportData | null>;
    };
    redis: RedisClientType;
    sendMail: (to: string, subject: string, text: string, from: string) => Promise<void>;
    io: Server;
    // Add other plugin properties here as needed
    redisStream: StreamService; // Add StreamService to Fastify instance
    // Add custom methods for presence and connected users
    getStatuses: (userIds: number[]) => Promise<string[]>;
  }
  interface FastifyReply {
    ok(message: string, data?: unknown): FastifyReply;
    created(message: string, data?: unknown): FastifyReply;
    // Do not add badRequest, conflict, etc. here—those are provided by @fastify/sensible
  }
  interface FastifyRequest {
    userId: number; // or string, depending on your usage
  }
  interface FastifyContextConfig {
    requiresNoSession?: boolean;
  }
}
declare module "ejs";