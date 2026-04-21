// ./services/auth-middleware.ts

import { FastifyInstance, FastifyRequest, FastifyReply, FastifyError } from "fastify";
import jwt from "jsonwebtoken";
import { deleteSessionCookie } from "./manage-cookie.js";
import { updateSession, deleteSession } from "./manage-session.js";
import * as Types from "../types/types.js"; // TypeScript types

export const authMiddleware = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
  // Access to Fastify instance
  const app: FastifyInstance = request.server;

  // 1. Check if route is configured to block if session exists
  const requiresNoSession: boolean = request.routeOptions?.config?.requiresNoSession ?? false;
  // app.log.info(`BLOCK IF SESSION EXISTS: ${requiresNoSession}`);

  // 2. Get the HttpOnly cookie
  const token: string | undefined = request.cookies.session;
  app.log.info(`Middleware called for route: ${request.routeOptions.url}`);

  // 3. Get JWT secret
  const JWT_SECRET: string = process.env.JWT_SECRET!;

  // 4. If no token provided
  if (!token) {
    if (requiresNoSession)
      return;
    return reply.unauthorized("Unauthorized.");
  }

  try {
    try {
      const payload: Types.JWTPayload = jwt.verify(token, JWT_SECRET);
      if (typeof payload === "string") {
        return reply.badRequest("Cookie is invalid or corrupted.");
      }
      // request.userId = payload.userId;
    } catch (error: any) {
      app.log.error(error, `JWT verification failed`);
      deleteSessionCookie(reply);
      return reply.unauthorized("Unauthorized.");
    }

    // 2. Load the session from Redis
    const key: string = `session:${token}`;

    // 3. Load session data
    const data: Record<string, string> = await app.redis.hGetAll(key);
  
    // 4. If no data found, session is invalid
    if (!data || !data.userId) {
      deleteSessionCookie(reply);
      return reply.unauthorized("Session invalid or expired.");
    }

    // 4. Check inactivity
    const last: number = Number(data.lastActivity);
    if (Date.now() - last > ((24 * 60 * 60 * 1000) - (60 * 1000))) { // 24 hours minus 1 minute buffer
      deleteSessionCookie(reply);
      await deleteSession(app, token);
      return reply.unauthorized("Session expired.");
    }

    // 5. Update activity (rolling session)
    await updateSession(app, token);

    // 6. Inject userId (requires extending the type or temporarily using 'any')
    (request as any).userId = Number(data.userId);
    if (requiresNoSession)
      return reply.badRequest("Already authenticated.");
    return;
  } catch (error: any) {
    app.log.error(error, `Redis connection error`);
    return reply.internalServerError("Internal server error.");
  }
};

// Middleware: update session if exists, but never block access
export const updateSessionIfExists = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
  const app: FastifyInstance = request.server;
  const token: string | undefined = request.cookies.session;

  if (!token)
    return;

  const JWT_SECRET: string = process.env.JWT_SECRET!;
  try {
    const payload: Types.JWTPayload = jwt.verify(token, JWT_SECRET);
      if (typeof payload === "string") {
        return;
      }

    // request.userId = payload.userId;
    // Load session from Redis
    const key: string = `session:${token}`;
    const data: Record<string, string> = await app.redis.hGetAll(key);
    if (!data || !data.userId)
      return;
    // Check inactivity (optional: you may want to expire session if too old)
    // after 24 hours of inactivity
    const last: number = Number(data.lastActivity);
    if (Date.now() - last > ((24 * 60 * 60 * 1000) - (60 * 1000))) { // 24 hours minus 1 minute buffer
      deleteSessionCookie(reply);
      await deleteSession(app, token);
      return;
    }
    // Update activity (rolling session)
    await updateSession(app, token);
    request.userId = Number(data.userId);
  } catch (error: any) {
    // Ignore errors, do not block access
    return;
  }
};