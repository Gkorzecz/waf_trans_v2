// ./plugins/standard-response.ts

import fp from "fastify-plugin";
import { FastifyInstance, FastifyReply } from "fastify";

const standardResponsePlugin = async (app: FastifyInstance): Promise<void> => {
  // Decorator for success 200 OK
  app.decorateReply("ok", function (this: FastifyReply, message: string, data: unknown = null) {
    this.status(200).send({
      statusCode: 200,
      error: null,
      message: message,
      code: "Ok",
      data: data
    });
    return this;
  });

  // Decorator for success 201 Created (e.g., Signup)
  app.decorateReply("created", function (this: FastifyReply, message: string, data: unknown = null) {
    this.status(201).send({
      statusCode: 201,
      error: null,
      message: message,
      code: "Created",
      data: data
    });
    return this;
  });
};

export default fp(standardResponsePlugin);
