import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { User } from "@prisma/client";

// Use a regular function, NOT an arrow function
export const verifyApiKey = async function(this: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const apiKey: string | undefined = Array.isArray(request.headers["x-api-key"])
    ? request.headers["x-api-key"][0]
    : request.headers["x-api-key"];

  if (!apiKey) {
    return reply.status(400).send({
      statusCode: 400,
      error: "Bad Request",
      message: "headers must have required property 'x-api-key'"
    });
  }
  // Here 'this' refers to 'app' instance
  const user: User | null = await this.prisma.user.findUnique({
    where: { apiKey: apiKey },
    select: { id: true }
  });
  if (!user) {
    return reply.status(401).send({
      statusCode: 401,
      error: "Unauthorized",
      message: "User not found for provided API Key"
    });
  }
  request.userId = user.id;
};
