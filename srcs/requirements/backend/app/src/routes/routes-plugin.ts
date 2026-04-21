// ./routes/routes-plugin.ts

// Import dependencies
import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import fp from "fastify-plugin";

// Import services
import { authMiddleware, updateSessionIfExists } from "../services/auth-middleware.js"; // authentication middleware
import handleControllerResponse from "../services/reply-manager.js"; // centralized controller response handling
import { verifyApiKey } from "../services/verify-api-key.js"; // API key verification middleware

// Import route handlers
import * as Controllers from "../controllers/controller.js"; // Authentication controllers

// Import schemas
import * as AjvS from "../schemas/ajv-schemas.js"; // AJV validation schemas
import * as ApiS from "../schemas/api-schemas.js"; // API schemas for documentation and validation
// Import types
import * as Types from "../types/types.js"; // TypeScript types


/* 
 * Main plugin to register all routes
 */
const routes = async (app: FastifyInstance): Promise<void> => {

  /** 
   * AUTH AND MANAGEMENT ROUTES
   * These routes handle user authentication, profile management, account settings, and data export functionalities.
   */
  // Profile update route (with file upload)
  app.post("/user/profile", { preValidation: authMiddleware }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {  
      const response: Types.ControllerResponse = await Controllers.updateProfile(app, request);
      return handleControllerResponse(reply, response);
  });

  // API key generation/reset route
  app.post("/user/apikey", { preValidation: authMiddleware, schema: AjvS.apiKey }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const response: Types.ControllerResponse = await Controllers.setApiKey(app, request);
      return handleControllerResponse(reply, response);
  });

  // Anonymize account route
  app.put("/user/anonymize", { preValidation: authMiddleware, schema: AjvS.anonymizeAccount }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const response: Types.ControllerResponse = await Controllers.anonymize(app, request, reply);
      return handleControllerResponse(reply, response);
  });

  // Sign up route
  app.post("/auth/signup", { preValidation: authMiddleware, config: { requiresNoSession: true }, schema: AjvS.signUp }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.signUp(app, request, reply);
    return handleControllerResponse(reply, response);
  });
  
  // Account validation route is defined directly in the route registration section because it has a specific flow and does not fit the standard controller pattern, but we can refactor it to use a controller if needed in the future.
  app.post("/auth/validate", { preValidation: authMiddleware, config: { requiresNoSession: true }, schema: AjvS.validateAccount }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.validateAccount(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // Sign in route
  app.post("/auth/signin", { preValidation: authMiddleware, config: { requiresNoSession: true }, schema: AjvS.signIn }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.signIn(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // OAuth callback route
  app.post("/auth/oauth/verify", { preValidation: authMiddleware, config: { requiresNoSession: true }, schema: AjvS.verifyOauth }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.oauthVerify(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // 2FA verification route
  app.post("/auth/2fa/verify", { preValidation: authMiddleware, config: { requiresNoSession: true }, schema: AjvS.verifyTwoFA }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.twoFAVerify(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // Forgot password route
  app.post("/auth/forgot/password", { preValidation: authMiddleware, config: { requiresNoSession: true }, schema: AjvS.forgotPassword }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.forgotPassword(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // Password reset route
  app.post("/auth/reset/password", { preValidation: authMiddleware, config: { requiresNoSession: true }, schema: AjvS.resetPassword }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.resetPassword(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // Sign out route
  app.post("/user/signout", { preValidation: authMiddleware }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.signOut(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // Current user info route
  app.get("/user/me", { preValidation: authMiddleware }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.getCurrentUserInfo(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // Export user data route
  app.get("/user/exportdata", { preValidation: authMiddleware, schema: AjvS.exportData }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse | void = await Controllers.exportUserData(app, request, reply);
    // Only send response if exportUserData did not already send a response (in case of error before headers sent)
    if (response) {
      return handleControllerResponse(reply, response);
    }
  });

  // Static images route
  app.get("/img/:filename", async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse | void = await Controllers.getImage(request, reply);
    // Only send response if getImage did not already send a response (in case of file found and sent)
    if (response) {
      return handleControllerResponse(reply, response);
    }
  });

  // Health check route
  app.get("/check/health", async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.healthCheck();
    return handleControllerResponse(reply, response);
  });


  /**
   * CHAT AND SOCIAL ROUTES
   * These routes handle the core functionalities of the chat application, including managing friendships,
   * rooms, messages, and search functionalities.
   */
  // Friend request route
  app.post("/friendship/request", { preValidation: authMiddleware, schema: { body: AjvS.id } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.friendRequest(app, request);
    return handleControllerResponse(reply, response);
  });

  // Friend request response route (accept or decline)
  app.patch("/friendship/request", { preValidation: authMiddleware, schema: AjvS.friendshipRequest }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.friendRequestResponse(app, request, reply);
    return handleControllerResponse(reply, response);
  });

  // Remove friendship route
  app.delete("/friendship", { preValidation: authMiddleware, schema: { body: AjvS.id } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.unfriend(app, request);
    return handleControllerResponse(reply, response);
  });

  // Blocked users list route TODO: maybe removed
  app.get("/user/blocked", { preValidation: authMiddleware }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.blockedUsers(app, request);
    return handleControllerResponse(reply, response);
  });

  // Block user route
  app.post("/user/block", { preValidation: authMiddleware, schema: { body: AjvS.id } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.blockUser(app, request);
    return handleControllerResponse(reply, response);
  });

  // Unblock user route
  app.delete("/user/block", { preValidation: authMiddleware, schema: { body: AjvS.id } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.unblockUser(app, request);
    return handleControllerResponse(reply, response);
  });

  // User profile by ID route
  app.get("/user/profile", { preValidation: authMiddleware, schema: { querystring: AjvS.id } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.getProfile(app, request);
    return handleControllerResponse(reply, response);
  });

  // Create room route
  app.post("/room/create", { preValidation: authMiddleware, schema: AjvS.topic }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.createRoom(app, request);
    return handleControllerResponse(reply, response);
  });

  // Join room route
  app.post("/room/join", { preValidation: authMiddleware, schema: { body: AjvS.id } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.joinRoom(app, request);
    return handleControllerResponse(reply, response);
  });

  // Leave room route
  app.post("/room/leave", { preValidation: authMiddleware, schema: { body: AjvS.id } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.leaveRoom(app, request);
    return handleControllerResponse(reply, response);
  });

  // Friendships list with cursor-based pagination route
  app.get("/friendship/requests", { preValidation: authMiddleware, schema: AjvS.cursor }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.friendshipsList(app, request);
    return handleControllerResponse(reply, response);
  });

  // Friends in a specific room with cursor-based pagination route
  app.get("/room/users/friends", { preValidation: authMiddleware, schema: AjvS.paginateFriendsOrOthers }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.friendsInRoom(app, request);
    return handleControllerResponse(reply, response);
  });

  // Messages in specific room with pagination route
  app.get("/room/messages", { preValidation: authMiddleware, schema: AjvS.paginateMessages }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.messagesInRoom(app, request);
    return handleControllerResponse(reply, response);
  });

  // Joined rooms with cursor-based pagination route
  app.get("/rooms/joined", { preValidation: authMiddleware, schema: AjvS.cursor }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.joinedRooms(app, request);
    return handleControllerResponse(reply, response);
  });

  // Search rooms by topic route with keyword parameter and type (joined or others)
  app.get("/search/rooms/topic", { preValidation: authMiddleware, schema: AjvS.SearchRooms }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.searchRooms(app, request);
    return handleControllerResponse(reply, response);
  });

  // Search users by username route
  app.get("/search/users", { preValidation: authMiddleware, schema: AjvS.searchUsers }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.searchUsers(app, request);
    return handleControllerResponse(reply, response);
  });

  // Search messages in a room by content route with keyword parameter
  app.get("/search/room/messages", { preValidation: authMiddleware, schema: AjvS.SearchMessages }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const response: Types.ControllerResponse = await Controllers.searchMessages(app, request);
    return handleControllerResponse(reply, response);
  });


  /**
   * API ROUTES
   * These routes are meant for API access and require API key authentication.
   * They provide functionalities such as getting user info, managing rooms, blocking users, exporting data, and updating settings.
   * They use the verifyApiKey middleware to authenticate requests based on the provided API key in the headers.
   */
  // add here a route for getting my created rooms 
  app.get("/api/me", { preHandler: verifyApiKey, schema: ApiS.me },
    async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const response: Types.ControllerResponse = await Controllers.apiMe(app, request);
      return handleControllerResponse(reply, response);
    }
  );

  // Get all joined rooms route
  app.get("/api/rooms/joined", { preHandler: verifyApiKey, schema: ApiS.joinedRooms },
    async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const response: Types.ControllerResponse = await Controllers.apiRoomsJoined(app, request);
      return handleControllerResponse(reply, response);
    }
  );

  // Block user route
  app.post("/api/block/:username", { preHandler: verifyApiKey, schema: ApiS.blockUser },
    async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const response: Types.ControllerResponse = await Controllers.apiBlock(app, request);
      return handleControllerResponse(reply, response);
    }
  );

  // Unblock user route
  app.delete("/api/block/:username", { preHandler: verifyApiKey, schema: ApiS.unblockUser },
    async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const response: Types.ControllerResponse = await Controllers.apiUnblock(app, request);
      return handleControllerResponse(reply, response);
    }
  );

  // Export data route (CSV or JSON) with API key authentication
  app.get("/api/exportdata/:type", { preHandler: verifyApiKey, schema: ApiS.exportData },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const response: Types.ControllerResponse | void = await Controllers.apiExportData(app, request, reply);
      // Only send response if exportUserData did not already sent a response (in case of error before headers sent)
      if (response) {
        return handleControllerResponse(reply, response);
      }
    }
  );

  // Route to toggle two-factor authentication using API key
  app.patch("/api/2fa", { preHandler: verifyApiKey, schema: ApiS.updateTwoFA },
    async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const response: Types.ControllerResponse = await Controllers.apiUpdateTwoFA(app, request);
      return handleControllerResponse(reply, response);
    }
  );

  // Route to update room topic using API key authentication with additional security checks to prevent abuse
  app.put("/api/update/room/:id", { preHandler: verifyApiKey, schema: ApiS.updateRoomTopic },
    async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
      const response: Types.ControllerResponse = await Controllers.apiUpdateRoomTopic(app, request);
      return handleControllerResponse(reply, response);
    }
  );



  /*
  * STATIC PAGES ROUTES
  * These routes serve the static pages for authentication, profile, chat, and legal information. 
  * They use the authMiddleware to check if the user is authenticated and render the appropriate EJS templates with the necessary data.
  * The routes for /signin, /signup, /forgot/password, /reset/password, and /validate require no session, so they are only accessible to unauthenticated users.
  * The routes for /profile and /chat require authentication, so they are only accessible to authenticated users.
  * The routes for /tos, /privacy, and /cookie-consent can be accessed by both authenticated and unauthenticated users, but the authMiddleware will update the session if it exists to provide the isAuthenticated variable to the templates.
  */
  // route /signin
  app.get("/oauth/callback", { preValidation: authMiddleware, config: { requiresNoSession: true } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const { code } = request.query as { code?: string };
    return reply.view("oauth-callback.ejs", { code, isAuthenticated: false });
  });

  // route /signin
  app.get("/signin", { preValidation: authMiddleware, config: { requiresNoSession: true } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    return reply.view("signin.ejs", { isAuthenticated: false });
  });

  // route /signup
  app.get("/signup", { preValidation: authMiddleware, config: { requiresNoSession: true } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    return reply.view("signup.ejs", { isAuthenticated: false });
  });

  // route /forgot/password
  app.get("/forgot/password", { preValidation: authMiddleware, config: { requiresNoSession: true } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    return reply.view("forgot-password.ejs", { isAuthenticated: false });
  });

  // route /reset/password
  app.get("/reset/password", { preValidation: authMiddleware, config: { requiresNoSession: true } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const { token } = request.query as { token?: string };
    return reply.view("reset-password.ejs", { token, isAuthenticated: false });
  });

  // route /validate
  app.get("/validate", { preValidation: authMiddleware, config: { requiresNoSession: true } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const { token } = request.query as { token?: string };
    return reply.view("validate-account.ejs", { token, isAuthenticated: false });
  });

  // route /chat
  app.get("/chat", { preValidation: authMiddleware }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    return reply.view("chat.ejs", { isAuthenticated: request.userId != null ? true : false });
  });

  // route /terms of service
  app.get("/tos", { preValidation: updateSessionIfExists }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    return reply.view("tos.ejs", { isAuthenticated: request.userId != null ? true : false });
  });

  // route /privacy policy
  app.get("/privacy", { preValidation: updateSessionIfExists, config: { requiresNoSession: true } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    return reply.view("privacy.ejs", { isAuthenticated: request.userId != null ? true : false });
  });

  // route /cookie consent policy
  app.get("/cookie-consent", { preValidation: updateSessionIfExists, config: { requiresNoSession: true } }, async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    return reply.view("cookie-consent.ejs", { isAuthenticated: request.userId != null ? true : false });
  });


}

export default fp(routes);