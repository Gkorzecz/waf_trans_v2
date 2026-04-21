// ./schemas/ajv-schemas.ts

// AJV schema for user signup
export const signUp = {
  body: {
    type: "object",
    required: ["email", "username", "password", "passwordConfirm", "acceptToS"],
    properties: {
      email: {
        type: "string",
        pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
        errorMessage: {
          pattern: "Invalid email format"
        }
      },
      username: {
        type: "string",
        pattern: "^[a-zA-Z0-9]{5,20}$",
        errorMessage: {
          pattern: "Username can only contain alphanumeric characters and must be 5-20 characters long"
        }
      },
      password: {
        type: "string",
        pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~])(?=.{8,})", // Min 8 char, 1 Uppercase, 1 Number, 1 Special Char
        errorMessage: {
          pattern: "Password must be at least 8 characters long, contain at least one uppercase letter, one number, and one special character [ !\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~ ]"
        }
      },
      passwordConfirm: {
        type: "string",
        pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~])(?=.{8,})", // Min 8 char, 1 Uppercase, 1 Number, 1 Special Char
        const: { "$data": "1/password" },
        errorMessage: {
          pattern: "Password confirmation must match the password requirements",
          const: "Password confirmation must match the password"
        }
      },
      acceptToS: {
        type: "boolean",
        const: true,
        errorMessage: {
          const: "You must accept the terms of service"
        }
      }
    },
    additionalProperties: false // Security: rejects unknown fields
  }
};

// AJV schema for user signin
export const signIn = {
  body: {
    type: "object",
    required: ["password", "identifier"],
    properties: {
      identifier: { 
        anyOf: [
          { 
            type: "string", 
            pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
          },
          { 
            type: "string", 
            pattern: "^[a-zA-Z0-9]{5,20}$",
          }
        ],
        errorMessage: "Must be a valid email or username (5-20 chars)"
      },
      password: {
        type: "string", 
        pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~])(?=.{8,})",
        errorMessage: {
          pattern: "Bad credentials"
        }
      }
    },
    additionalProperties: false
}

};

// AJV schema for 2FA verification
export const verifyTwoFA = {
  body: {
    type: "object",
    required: ["code"],
    properties: {
      code: {
        type: "string", 
        pattern: "^\\d{6}$", // 6 digits
        errorMessage: {
          pattern: "Invalid 2FA code format"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema for user forgot password
export const forgotPassword = {
  body: {
    type: "object",
    required: ["email"],
    properties: {
      email: {
        type: "string", 
        pattern: "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$",
        errorMessage: {
          pattern: "Invalid email format"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema for user erase account
export const anonymizeAccount = {
  body: {
    type: "object",
    required: ["anonymize"],
    properties: {
      anonymize: {
        type: "boolean",
        const: true,
        errorMessage: {
          const: ""
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema for user reset password
export const resetPassword = {
  body: {
    type: "object",
    required: ["password", "passwordConfirm", "token"],
    properties: {
      token: {
        type: "string",
        errorMessage: {
          type: "Invalid token"
        }
      },
      password: {
        type: "string",
        pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~])(?=.{8,})", // Min 8 char, 1 Uppercase, 1 Number, 1 Special Char
        errorMessage: {
          pattern: "Password must be at least 8 characters long, contain at least one uppercase letter, one number, and one special character [ !\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~ ]"
        }
      },
      passwordConfirm: {
        type: "string",
        // pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~])(?=.{8,})", // Min 8 char, 1 Uppercase, 1 Number, 1 Special Char
        const: { "$data": "1/password" },
        errorMessage: {
          // pattern: "Password confirmation must match the password requirements",
          const: "Password confirmation must match the password"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema for user profile update
export const updateProfile = {
  type: "object",
  properties: {
    username: { 
      type: "string", 
      pattern: "^[a-zA-Z0-9_]{5,20}$",
      errorMessage: {
        pattern: "Username can only contain alphanumeric characters and underscores, and must be 5-20 characters long"
      }
    },
    password: { 
      type: "string", 
      pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~])(?=.{8,})", // Min 8 char, 1 Uppercase, 1 Number, 1 Special Char
      errorMessage: {
        pattern: "Password must be at least 8 characters long, contain at least one uppercase letter, one number, and one special character"
      }
    },
    passwordConfirm: {
      type: "string", 
      pattern: "^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!\"#$%&'()*+,\\-./:;<=>?@[\\\\\\]^_`{|}~])(?=.{8,})", // Min 8 char, 1 Uppercase, 1 Number, 1 Special Char
      errorMessage: {
        pattern: "Password confirmation must match the password requirements"
      }
    },
    twoFA: {
      type: "boolean"
    }
  },
  additionalProperties: false
};

// AJV schema for friendshipRequest
export const friendshipRequest = {
  body: {
    type: "object",
    required: ["id", "status"],
    properties: {
      id: {
        type: "integer",
        minimum: 1,
        errorMessage: {
          type: "Id must be a number",
          minimum: "Id must be greater than 0"
        }
      },
      status: {
        type: "boolean",
        errorMessage: {
          type: "Invalid status"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema for id parameter
// do not specify here body or query for accepting both
export const id = {
  type: "object",
  required: ["id"],
  properties: {
    id: {
      type: "integer",
      minimum: 1,
      errorMessage: {
        type: "The id must be a number",
        required: "The id is required"

      }
    }
  },
  additionalProperties: false
};

// AJV schema for cursor query parameter
export const cursor =  {
  querystring: {
    type: "object",
    properties: {
      cursor: {
        type: ["integer"],
        errorMessage: {
          type: "The cursor must be a number"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema for creating a room with topic
export const topic = {
  body: {
    type: "object",
    required: ["topic"],
    properties: {
      topic: {
        type: "string",
        minLength: 5,
        maxLength: 20,
        errorMessage: {
          type: "Invalid topic",
          minLength: "Topic must be at least 5 characters long",
          maxLength: "Topic must be at most 20 characters long"
        }
      }
    },
    additionalProperties: false
  }
};


// AJV schema for apikey
export const apiKey = {
  body: {
    type: "object",
    required: ["reset"],
    properties: {
      reset: {
        type: "boolean",
        errorMessage: {
          type: "The reset field must be a boolean",
          required: "A reset field is required"
        }
      }
    },
    additionalProperties: false 
  }
};

// AJV schema for validate
export const validateAccount = {
  body: {
    type: "object",
    required: ["token"],
    properties: {
      token: {
        type: "string",
        minLength: 10, 
        errorMessage: {
          type: "The validation token must be a string",
          required: "A validation token is required"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema for verify OAuth
export const verifyOauth = {
  body: {
    type: "object",
    required: ["code"],
    properties: {
      code: {
        type: "string",
        minLength: 1,
        errorMessage: {
          type: "The OAuth code must be a string",
          required: "The authorization code is missing"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema for export data
export const exportData = {
  querystring: {
    type: "object",
    required: ["type"],
    properties: {
      type: {
        type: "string",
        enum: ["csv", "json"],
        errorMessage: {
          type: "The format type must be a string",
          enum: "Invalid format. Please choose 'csv' or 'json'",
          required: "You must specify an export format (csv or json)"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema to paginate friends
export const paginateFriendsOrOthers = {
  querystring: {
    type: "object",
    properties: {
      cursor: {
        type: "integer",
        minimum: 1,
        errorMessage: {
          type: "The cursor must be a valid number"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema to paginate messages in a room
export const paginateMessages = {
  querystring: {
    type: "object",
    required: ["id"],
    properties: {
      id: {
        type: "integer",
        minimum: 1,
        errorMessage: {
          type: "Room id must be a valid integer",
          required: "Room id is required"
        }
      },
      cursor: {
        type: "string",
        pattern: "^\\d+-\\d+$", // Pattern for Redis Stream ID (e.g., '1771401811671-0')
        errorMessage: {
          type: "The cursor must be a valid string",
          pattern: "The cursor must be a valid Redis Stream ID"
        }
      }
    },
    additionalProperties: false
  }
};


// AJV schema to search rooms by topic keyword
export const SearchRooms = {
  querystring: {
    type: "object",
    required: ["keyword", "filter"],
    properties: {
      keyword: {
        type: "string",
        minLength: 5,
        maxLength: 20,
        // Le pattern ci-dessous empêche les chaînes composées uniquement d'espaces
        pattern: "^(?!\\s*$).+", 
        errorMessage: {
          type: "The search keyword must be a string",
          minLength: "Search keyword is too short (min 5 characters)",
          maxLength: "Search keyword is too long (max 20 characters)",
          pattern: "Search keyword cannot be empty or only spaces",
          required: "Search keyword is required"
        }
      },
      filter: {
        type: "string",
        enum: ["joined", "others"],
        errorMessage: {
          enum: "Filter must be either 'joined' or 'others'",
          required: "Filter parameter is required"
        }
      },
      cursor: {
        type: "integer",
        minimum: 1,
        errorMessage: {
          type: "The cursor must be a valid integer",
          minimum: "The cursor must be a positive integer"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema to search users by keyword (query)
export const searchUsers = {
  querystring: {
    type: "object",
    required: ["keyword", "filter"],
    properties: {
      keyword: {
        type: "string",
        minLength: 5,
        maxLength: 20,
        pattern: "^(?!\\s*$).+",
        errorMessage: {
          minLength: "Search keyword is too short (min 5 characters)",
          maxLength: "Search keyword is too long (max 20 characters)",
          pattern: "Query cannot be empty",
          required: "Search keyword is required"
        }
      },
      filter: {
        type: "string",
        enum: ["friends", "others"],
        errorMessage: {
          enum: "Filter must be either 'friends' or 'others'",
          required: "Filter parameter is required"
        }
      },
      cursor: {
        type: "integer",
        minimum: 1,
        errorMessage: {
          type: "The cursor must be a valid integer",
          minimum: "The cursor must be a positive integer"
        }
      }
    },
    additionalProperties: false
  }
};

// AJV schema to search messages by roomId and keyword (query)
export const SearchMessages = {
  querystring: {
    type: "object",
    required: ["id", "keyword"],
    properties: {
      id: {
        type: "integer",
        minimum: 1,
        errorMessage: {
          type: "Room id must be an number",
          minimum: "Room id must be greater than 0"
        }
      },
      keyword: {
        type: "string",
        minLength: 5,
        maxLength: 50,
        pattern: "^(?!\\s*$).+", 
        errorMessage: {
          minLength: "Search keyword is too short (minimum 5 characters)",
          maxLength: "Search keyword is too long (maximum 50 characters)",
          pattern: "Search keyword cannot be empty or only whitespace"
        }
      },
      cursor: {
        type: "string",
        pattern: "^\\d+-\\d+$", // Pattern for Redis Stream ID (e.g., '1771401811671-0')
        errorMessage: {
          type: "The cursor must be a valid string",
          pattern: "The cursor must be a valid Redis Stream ID"
        }
      }
    },
    additionalProperties: false
  }
};