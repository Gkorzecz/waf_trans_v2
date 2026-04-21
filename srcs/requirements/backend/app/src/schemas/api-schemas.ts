// ./schemas/api-schemas.ts

// API schema to get own profile (me)
export const me =  {
  tags: ["Me"],
  summary: "Get own profile", // Short title in Swagger
  description: "Retrieves own profile, object",
  security: [{ apiKeyAuth: [] }],
  headers: {
    type: "object",
    properties: {
      "x-api-key": { type: "string", description: "Secret key to access the API" }
    },
    required: ["x-api-key"] // Make the header mandatory
  },
  response: {
    200: {
      type: "object",
      title: "OwnProfile", // Give model name in Swagger
      properties: {
        id: { type: "integer", example: 42 },
        email: { type: "string", format: "email", example: "student@42.fr" },
        username: { type: "string", example: "Pierre" },
        avatarUrl: { type: "string", nullable: true, example: "default.png" },
        twoFA: { type: "boolean", example: false },
        validated: { type: "boolean", example: false },
        apiKey: { type: "string", nullable: true, example: "your-api-key" },
        createdAt: { type: "string", example: "2026-02-12T01:15:50.223Z" }
      }
    },
    400: {
      description: "Missing API Key",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 400 },
        error: { type: "string", example: "Bad Request" },
        message: { type: "string", example: "headers must have required property 'x-api-key'" }
      }
    },
    401: {
      description: "Missing API Key or invalid",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 401 },
        error: { type: "string", example: "Unauthorized" },
        message: { type: "string", example: "User not found for provided API Key" }
      }
    },
    500: {
      description: "Internal Server Error",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 500 },
        error: { type: "string", example: "Internal Server Error" },
        message: { type: "string", example: "Internal server error." }
      }
    }
  }
};

// API schema to get all joined rooms
export const joinedRooms =  {
  tags: ["Joined"],
  summary: "Get all joined rooms",
  description: "Retrieves all joined rooms, array of objects",
  security: [{ apiKeyAuth: [] }],
  headers: {
    type: "object",
    properties: {
      "x-api-key": { type: "string", description: "Secret key to access the API" }
    },
    required: ["x-api-key"]
  },
  response: {
    200: {
      type: "array",
      items: {
        type: "object",
        title: "JoinedRooms",
        properties: {
          id: { type: "integer", example: 42 },
          topic: { type: "string", example: "Let's talk about transcendence" },
          createdAt: { type: "string", example: "2026-02-12T01:15:50.223Z" },
          unreadCount: { type: "integer", example: 5 },
          connectedCount: { type: "integer", example: 3 }
        }
      }
    },
    400: {
      description: "Missing API Key",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 400 },
        error: { type: "string", example: "Bad Request" },
        message: { type: "string", example: "headers must have required property 'x-api-key'" }
      }
    },
    401: {
      description: "Missing API Key or invalid",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 401 },
        error: { type: "string", example: "Unauthorized" },
        message: { type: "string", example: "User not found for provided API Key" }
      }
    },
    500: {
      description: "Internal Server Error",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 500 },
        error: { type: "string", example: "Internal Server Error" },
        message: { type: "string", example: "Internal server error." }
      }
    }
  }
};

// API schema to update created room
export const updateRoomTopic = {
  tags: ["Rooms"],
  summary: "Update room",
  description: "Update a room by id",
  security: [{ apiKeyAuth: [] }],
  headers: {
    type: "object",
    properties: {
      "x-api-key": { type: "string", description: "Secret key to access the API" }
    },
    required: ["x-api-key"]
  },
  params: {
    type: "object",
    properties: { id: { type: "integer" } },
    required: ["id"]
  },
  body: {
    type: "object",
    properties: {
      topic: { minLength: 5, maxLength: 20, type: "string" }
    },
    required: ["topic"]
  },
  response: {
    200: {
      type: "object",
      title: "Update Room",
      properties: {
        message: { type: "string", example: "You updated the room." }
      }
    },
    400: {
      description: "Missing API Key",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 400 },
        error: { type: "string", example: "Bad Request" },
        message: { type: "string", example: [
            "headers must have required property 'x-api-key'",
            "body/topic must NOT have fewer than 5 characters",
            "body/topic must NOT have more than 20 characters"
          ]
        }
      }
    },
    401: {
      description: "Missing API Key or invalid",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 401 },
        error: { type: "string", example: "Unauthorized" },
        message: { type: "string", example: "User not found for provided API Key" }
      }
    },
    403: {
      description: "Forbidden - user is not the creator of the room",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 403 },
        error: { type: "string", example: "Forbidden" },
        message: { type: "string",
          example: [
            "Only the creator of the room can update the topic.",
            "You can update only if you are the only participant in the room."
          ]
        }
      }
    },
    404: {
      description: "Room not found",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 404 },
        error: { type: "string", example: "Not Found" },
        message: { type: "string", example: "Room not found" }
      }
    },
    500: {
      description: "Internal Server Error",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 500 },
        error: { type: "string", example: "Internal Server Error" },
        message: { type: "string", example: "Internal server error." }
      }
    }
  }
};

// API schema to modify two-factor authentication
export const updateTwoFA = {
  tags: ["Security"],
  summary: "Modify two-factor authentication",
  description: "Enable or disable two-factor authentication via API key",
  security: [{ apiKeyAuth: [] }],
  headers: {
    type: "object",
    properties: {
      "x-api-key": { type: "string", description: "Secret key to access the API" }
    },
    required: ["x-api-key"]
  },
  body: {
    type: "object",
    properties: {
      twoFA: { type: "boolean" }
    },
    required: ["twoFA"]
  },
  response: {
    200: {
      type: "object",
      properties: {
        message: { type: "string", example: "Two-factor authentication disabled/ enabled." }
      }
    },
    400: {
      description: "Missing API Key",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 400 },
        error: { type: "string", example: "Bad Request" },
        message: { type: "string", example: [
            "headers must have required property 'x-api-key'",
            "Body is not valid JSON but content-type is set to 'application/json'"
          ]
        }
      }
    },
    401: {
      description: "Missing API Key or invalid",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 401 },
        error: { type: "string", example: "Unauthorized" },
        message: { type: "string", example: "User not found for provided API Key" }
      }
    },
    404: {
      description: "User not found",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 404 },
        error: { type: "string", example: "Not Found" },
        message: { type: "string", example: "User not found" }
      }
    },
    500: {
      description: "Internal Server Error",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 500 },
        error: { type: "string", example: "Internal Server Error" },
        message: { type: "string", example: "Internal server error." }
      }
    }
  }
};

// API schema to block user with a param id
export const blockUser = {
  tags: ["Users"],
  summary: "Block user",
  description: "Block a user by username",
  security: [{ apiKeyAuth: [] }],
  headers: {
    type: "object",
    properties: {
      "x-api-key": { type: "string", description: "Secret key to access the API" }
    },
    required: ["x-api-key"]
  },
  params: {
    type: "object",
    properties: { username: { minLength: 5, maxLength: 20, type: "string" }},
    required: ["username"]
  },
  response: {
    200: {
      type: "object",
      title: "Block",
      properties: {
        message: { type: "string", example: "You blocked Frank." }
      }
    },
    400: {
      description: "Missing API Key or invalid request",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 400 },
        error: { type: "string", example: "Bad Request" },
        message: { type: "string",
          example: [
            "headers must have required property 'x-api-key'",
            "You cannot block yourself.",
            "User is already blocked."
          ]
        }
      }
    },
    401: {
      description: "Missing API Key or invalid",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 401 },
        error: { type: "string", example: "Unauthorized" },
        message: { type: "string", example: "User not found for provided API Key" }
      }
    },
    404: {
      description: "User not found",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 404 },
        error: { type: "string", example: "Not Found" },
        message: { type: "string", example: "User not found" }
      }
    },
    500: {
      description: "Internal Server Error",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 500 },
        error: { type: "string", example: "Internal Server Error" },
        message: { type: "string", example: "Internal server error." }
      }
    }
  }
};

// API schema to remove blocked user with a param id
export const unblockUser = {
  tags: ["Users"],
  summary: "Remove blocked user",
  description: "Remove a user from blocked list by username",
  security: [{ apiKeyAuth: [] }],
  headers: {
    type: "object",
    properties: {
      "x-api-key": { type: "string", description: "Secret key to access the API" }
    },
    required: ["x-api-key"]
  },
  params: {
    type: "object",
    properties: { username: { minLength: 5, maxLength: 20, type: "string" } },
    required: ["username"]
  },
  response: {
    200: {
      type: "object",
      title: "Unblock",
      properties: {
        message: { type: "string", example: "You removed Frank from your blocked list." }
      }
    },
    400: {
      description: "Missing API Key",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 400 },
        error: { type: "string", example: "Bad Request" },
        message: { type: "string",
          example: [
            "headers must have required property 'x-api-key'",
            "You cannot unblock yourself."
          ]
        }
      }
    },
    401: {
      description: "Missing API Key or invalid",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 401 },
        error: { type: "string", example: "Unauthorized" },
        message: { type: "string",
          example: [
            "User not found for provided API Key",
            "User is not blocked."
          ]
        }
      }
    },
    404: {
      description: "User not found",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 404 },
        error: { type: "string", example: "Not Found" },
        message: { type: "string", example: "User not found" }
      }
    },
    500: {
      description: "Internal Server Error",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 500 },
        error: { type: "string", example: "Internal Server Error" },
        message: { type: "string", example: "Internal server error." }
      }
    }
  }
};

// API schema to remove friendship with a param id
export const exportData = {
  tags: ["Export"],
  summary: "Export data",
  description: "Export all own data by type (json or csv) in a zip file",
  security: [{ apiKeyAuth: [] }],
  headers: {
    type: "object",
    properties: {
      "x-api-key": {
        type: "string",
        description: "Secret key to access the API"
      }
    },
    required: ["x-api-key"]
  },
  params: {
    type: "object",
    properties: { type: { type: "string", enum: ["csv", "json"] } },
    required: ["type"]
  },
  response: {
    200: {
      // For binary/zip file, often define "binary" format 
      // Or omit the response schema to allow for raw streaming.
      description: "ZIP file containing all user data",
      content: {
        "application/zip": {
          schema: { type: "string", format: "binary" }
        }
      }
    },
    400: {
      description: "Missing API Key",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 400 },
        error: { type: "string", example: "Bad Request" },
        message: { type: "string", example: "headers must have required property 'x-api-key'" }
      }
    },
    401: {
      description: "Missing API Key or invalid",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 401 },
        error: { type: "string", example: "Unauthorized" },
        message: { type: "string", example: "User not found for provided API Key" }
      }
    },
    500: {
      description: "Internal Server Error",
      type: "object",
      properties: {
        statusCode: { type: "integer", example: 500 },
        error: { type: "string", example: "Internal Server Error" },
        message: { type: "string", example: "Internal server error." }
      }
    }
  }
};