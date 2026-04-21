// ./services/reply-manager.ts

import { FastifyReply } from "fastify";
import * as Types from "../types/types.js"; // TypeScript types

// Centralized controller response handling based on status code
export default function handleControllerResponse(reply: FastifyReply, response: Types.ControllerResponse): FastifyReply {
  const { statusCode, message, data }: Types.ControllerResponse = response;

  // Centralized handling of controller responses based on status code
  switch (statusCode) {
    case 200: {
      if (message) {
        return reply.ok(message, data);
      }
      return reply.send(data);
    }
    case 201: {
      if (message) {
        return reply.created(message, data);
      }
      return reply.send(data);
    }
    case 400:
      return reply.badRequest(message);
    
    case 401:
      return reply.unauthorized(message);

    case 403:
      return reply.forbidden(message);

    case 404:
      return reply.notFound(message);

    case 409:
      return reply.conflict(message); // Very useful for Prisma (P2002)

    case 500:
      return reply.internalServerError(message);

    default:
      // If the code is not specifically mapped, use the standard send with the provided status code
      return reply.status(statusCode).send({
        message: "Unknown Error",
        statusCode
      });
  }
}