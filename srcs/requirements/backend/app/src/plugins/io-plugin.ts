// ./plugins/io-plugin.ts

import { FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import { Server } from "socket.io";
import { createClient, RedisClientType } from "redis";
import { createAdapter } from "@socket.io/redis-adapter";
import * as Types from "../types/types.js"; // TypeScript types

function setupFailFastRuntime(app: FastifyInstance, redis: RedisClientType, label: string) {
  const die = (reason: string, error?: unknown) => {
    // log minimal + exit
    app.log.error({ error }, `[FAIL-FAST] Redis ${label} ${reason}`);
    process.exit(1);
  };

  redis.on("error", (error: any) => die("error", error));
  redis.on("end", () => die("connection ended"));
  // optional (according to version): redis.on("reconnecting", ...) for logging only
}

async function connectRedisFailFast(app: FastifyInstance, redis: RedisClientType, label: string) {
  try {
    await redis.connect();
    // Important: prove that Redis really responds
    await redis.ping();
  } catch (error: any) {
    app.log.error({ error }, `[BOOT FAIL] Redis ${label} not reachable`);
    // ensure proper closure if connect partially
    try { await redis.disconnect(); } catch {}
    throw error; // => Fastify does NOT start
  }
}

const ioPlugin = async (app: FastifyInstance, options: Types.SocketOptions): Promise<void> => {
  const redisOptions = {
    url: `redis://:${process.env.REDIS_PASSWORD}@redis:6379`,
  };

  const pubClient: RedisClientType = createClient(redisOptions);
  const subClient: RedisClientType = pubClient.duplicate();

  // 1) FAIL-FAST AT BOOT (if Redis down => throw => Fastify does NOT start)
  await Promise.all([
    connectRedisFailFast(app, pubClient, "pub"),
    connectRedisFailFast(app, subClient, "sub"),
  ]);

  // 2) FAIL-FAST AT RUNTIME (if Redis goes down => exit(1) => restart orchestrator)
  setupFailFastRuntime(app, pubClient, "pub");
  setupFailFastRuntime(app, subClient, "sub");

  // 3) Socket.IO + adapter Redis
  const io: Server = new Server(app.server, options);
  io.adapter(createAdapter(pubClient, subClient));

  app.decorate("io", io);

  // 4) Cleanup
  app.addHook("onClose", async () => {
    io.close();
    try { await pubClient.disconnect(); } catch {}
    try { await subClient.disconnect(); } catch {}
  });
};

export default fp(ioPlugin);
