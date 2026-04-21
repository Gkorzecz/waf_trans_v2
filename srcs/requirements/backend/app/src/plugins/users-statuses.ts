// ./plugins/users-statuses.ts

import fp from "fastify-plugin";
import { FastifyInstance, FastifyPluginAsync } from "fastify";

const usersStatusesPlugin: FastifyPluginAsync = async (app: FastifyInstance) => {
  app.decorate("getStatuses", async function (ids: number[]): Promise<string[]> {
    // @ts-ignore
    const pipeline = app.redis.multi();
    if (ids.length === 0) {
      return [];
    }

    ids.forEach((id: number) => {
      pipeline.hGetAll(`user:${id}:presence`);
    });

    const results = await pipeline.exec() as unknown as Array<Record<string, string>>;

    return (results ?? []).map((res: Record<string, string>) => {
      if (res && res.doNotDisturb === "true") {
        return "offline";
      }
      return res?.status || "offline";
    });
  });
};

export default fp(usersStatusesPlugin);

