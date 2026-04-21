// ./server.ts

// Import dependencies
import Fastify, { FastifyInstance } from "fastify"; // main framework
import fastifyCors from "@fastify/cors"; // for CORS support
import { Ajv } from "ajv"; // for custom validation
import _ajvErrors from "ajv-errors"; // for custom error messages
import _ajvFormats from "ajv-formats"; // for format validations
import _ajvKeywords from "ajv-keywords"; // for additional keywords
import fastifyView from "@fastify/view"; // for template rendering remove before defence
import ejs from "ejs"; // template engine remove before defence
import multipart from "@fastify/multipart"; // for file uploads
import { fastifyCookie } from "@fastify/cookie"; // for cookie management
import sensible from "@fastify/sensible"; // for standard HTTP errors
import fastifyStatic from "@fastify/static"; // for serving static files (avatars, imgs, etc.)

import path from "path"; // for path manipulations
import { fileURLToPath } from "url"; // for __dirname in ES modules
import rateLimit from "@fastify/rate-limit"; // for rate limiting to protect against brute-force attacks
import fastifySwagger from "@fastify/swagger"; // for API documentation, can be removed before defence
import fastifySwaggerUI from "@fastify/swagger-ui"; // for API documentation, can be removed before defence

// Import services
import { authMiddleware } from "./services/auth-middleware.js"; // authentication middleware
import { setupCleanupJob } from "./services/cleanup.js"; // periodic cleanup job remove users not validated
import { syncGlobalRoom, populateDataBase } from "./services/global-room.js"; // sync global room and system user
import { setupSocketIOAuthentication } from "./services/socketio.js"; // Socket.IO authentication setup and handlers

// Import plugins
import redisPlugin from "./plugins/redis-plugin.js"; // Redis plugin
import standardResponsePlugin from "./plugins/standard-response.js"; // standard response plugin
import gmailPlugin from "./plugins/mailer.js"; // Gmail mailer plugin
import prismaPlugin from "./plugins/prisma.js"; // Prisma plugin
import ioPlugin from "./plugins/io-plugin.js"; // Socket.IO plugin
import usersStatusesPlugin from "./plugins/users-statuses.js"; // Redis plugin for user statuses
import routes from "./routes/routes-plugin.js"; // Main plugin to register all routes

// Import workers
import startArchiveProcessor from "./workers/archive-processor.js" // archive messages and last_read

// Import AJV schemas and types
import * as Types from "./types/types.js"; // TypeScript types

// Determine __dirname in ES module
const __filename: string = fileURLToPath(import.meta.url);
const __dirname: string = path.dirname(__filename);

// Create Fastify instance
const app: FastifyInstance = Fastify({
  logger: process.env.MODE === "dev",
  ajv: {
    customOptions: {
      allErrors: true,
      $data: true
    }
  },
  // Important if you are behind nginx/proxy (otherwise secure cookie can bug) in production
  trustProxy: true
});



// Function to start everything
async function start(): Promise<void> {
  try {
    // Configure rate limiting
    await app.register(rateLimit, {
      max: 100, // Max number of requests
      timeWindow: "1 minute" // Time window for the quota
    });

    // Support for CORS
    await app.register(fastifyCors, {
      origin: ["http://localhost:3000", "http://127.0.0.1:3000", "https://localhost:4443", "https://127.0.0.1:4443"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true
    });

    // Support for cookies (Required for authMiddleware) plugin
    await app.register(fastifyCookie);

    // Support for Swagger documentation with custom transform to hide non-API routes
    await app.register(fastifySwagger, {
      openapi: {
        info: {
          title: "Transcendence API",
          description: "API documentation for interacting with the database",
          version: "1.0.0"
        },
        // openapi: "3.0.3",
        servers: [
          { url: "http://localhost:3000" },
          { url: "http://127.0.0.1:3000" }
        ],
        components: {
          securitySchemes: {
            apiKeyAuth: {        // This is the internal identifier for your route schemas
              type: "apiKey",    // The type remains apiKey
              in: "header",      // Changed 'cookie' to 'header'
              name: "x-api-key"  // The exact name of the header your preHandler checks
            }
          }
        }
      },
      // The transform function decides what ends up in Swagger
      transform: ({ schema, url }) => {
        // If the URL does not start with /api/, hide the route
        if (!url.startsWith("/api/")) {
          return { schema: { ...schema, hide: true }, url };
        }
        return { schema, url };
      }
    });

    // Create a isolated context for Swagger UI
    await app.register(async (instance: FastifyInstance) => {
      // Apply authentication middleware to Swagger UI routes to protect the documentation
      instance.addHook("preHandler", authMiddleware);
      // Register Swagger UI with the same route prefix as defined in fastifySwagger
      await instance.register(fastifySwaggerUI, {
        routePrefix: "/api/documentation",
        staticCSP: true, // Recommended for security
        uiConfig: {}
      });
    });

    // Support for sensible errors
    await app.register(sensible);

    // Support for sendFile plugin
    await app.register(fastifyStatic, {
      root: "/data/uploads", // directory for your static files
      prefix: "/img/", // optional: default '/'
      decorateReply: true // to avoid conflict with previous registration
    });

    // Support for EJS /views
    await app.register(fastifyView, {
      engine: { ejs },
      root: path.join(__dirname, "views"), // directory for your .ejs files
    });

    // Support for multipart/form-data plugin
    await app.register(multipart, {
      limits: {
        fileSize: 10 * 1024 * 1024,  // Max 10 MB per file
        fieldNameSize: 100,          // Max 100 octets for field name
        fieldSize: 10000,            // Max 10 ko for field value
        fields: 10                   // Max 10 fields per request
      }
    });

    // Redis options
    const redisOptions: { url: string } = {
      url: `redis://:${process.env.REDIS_PASSWORD}@redis:6379`
    };
    // Support Redis plugin with URL
    await app.register(redisPlugin, redisOptions);

    // support for redis user status plugin
    await app.register(usersStatusesPlugin);

    // Support for database (SQLite with migrations, API, etc.) plugin
    await app.register(prismaPlugin);

    // Support for Gmail (OAuth2) plugin
    await app.register(gmailPlugin);

    // Support for standard response plugin
    await app.register(standardResponsePlugin);

    // Schedule cleanup job service
    await setupCleanupJob(app);

    // Initialize AJV plugins use .default to prevent issues with ES modules
    const ajvErrors = typeof _ajvErrors === "function" ? _ajvErrors : _ajvErrors.default;
    const ajvFormats = typeof _ajvFormats === "function" ? _ajvFormats : _ajvFormats.default;
    const ajvKeywords = typeof _ajvKeywords === "function" ? _ajvKeywords : _ajvKeywords.default;

    // AJV setup for JSON schema validation with allErrors, $data, and coerceTypes options enabled
    // for better validation and error reporting
    const ajv: Ajv = new Ajv({ allErrors: true, $data: true, coerceTypes: true });
    ajvErrors(ajv);
    ajvFormats(ajv);
    ajvKeywords(ajv);

    // Set the validator compiler for Fastify
    app.setValidatorCompiler(({ schema }) => ajv.compile(schema));

    // app.log.info("Test log: add websocket server !");
    // Socket.io options
    const socketOptions: Types.SocketOptions = {
      cors: {
        origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
        methods: ["GET", "POST"], // For maximum compatibility, websocket or fallback to polling
        credentials: true // Allow cookies to be sent
      },
      path: "/ws",
      pingInterval: 20000,
      pingTimeout: 5000
    };
    // Support for WebSocket (Socket.io) plugin
    await app.register(ioPlugin, socketOptions);

    // Setup Socket.IO authentication and handling
    setupSocketIOAuthentication(app);

    // Add routes from plugins
    await app.register(routes);
    // Next routes to be added in the future, for now we keep all chat routes in the main file for simplicity

    // Wait until everything is ready
    await app.ready();

    app.log.info({ swagger: app.swagger() }, "swagger json");

    // Log that the server is ready to start
    // app.log.info("Test log: server ready to start !");
    // Starting the server
    await app.listen({ port: 3000, host: "0.0.0.0" });

    // Synchronize global room from SQLite
    if (!(await syncGlobalRoom(app).then(() => true).catch(() => false))) {
      // app.log.error("Error during global room synchronization");
      process.exit(1);
    }

    // Call is made here, just after startup
    // We do not put "await" in front to avoid blocking the rest of the server,
    // because startArchiveProcessor contains an infinite while(true) loop.
    startArchiveProcessor(app);

    if (process.env.MODE === "dev") {
      populateDataBase(app).catch((error: any) => {
        app.log.error(error, "Error injecting test data");
      });
    }

    app.log.info("Fastify file upload server running on http://localhost:3000");
  } catch (error: any) {
    // Here, we will see the real error if it crashes
    app.log.error(`Server startup error: ${error}`);
    process.exit(1);
  }
};

// Securely start the server
start().catch((error: any) => {
  app.log.error(`Uncaught fatal error: ${error}`);
  process.exit(1);
});
