// ./controllers/controller.ts

// Import dependencies
import { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { writeFile, unlink } from "fs/promises"; // for promise-based file operations
import { uuidv7 } from "uuidv7"; // for unique IDs
import { fileTypeFromBuffer } from "file-type"; // for file type detection
import bcrypt from "bcrypt"; // for password hashing
import path from "path"; // for path manipulations
import { Prisma, User, Participant, Room, FriendshipRequest, Friend, Blocked, PasswordResetToken } from "@prisma/client"; // ORM for database and Prisma models ("@prisma/client": "^6.19.2")
import { MultipartFile, MultipartValue } from "@fastify/multipart"; // for file uploads
import jwt from "jsonwebtoken"; // for JWT handling
import archiver from "archiver"; // for creating zip archives
import { Transform } from "stream"; // for stream handling
import * as format from "@fast-csv/format"; // updated import syntax
import { existsSync } from "fs"; // for file system operations

// Import services
import { authMiddleware } from "../services/auth-middleware.js"; // authentication middleware
import { FileValidator } from "../services/file-validator.js"; // file validation
// import handleControllerResponse from "../services/reply-manager.js"; // centralized controller response handling
import { validateUpdateProfile } from "../services/profile-validator.js"; // AJV validation for profile update
import { setCookie, setSessionCookie, deleteSessionCookie } from "../services/manage-cookie.js"; // cookie management
import { createSession, deleteSession } from "../services/manage-session.js"; // session management
import { normalizePair } from "../services/normalize-pair.js"; // utility function for normalizing pairs (user IDs, lowest first highest second)
import { getConnectedUsers } from "../services/get-connected-users.js";

// Import types
import * as Types from "../types/types.js"; // TypeScript types


/**
 * Utils controllers functions
 * These functions are used by the controllers and can be tested independently.
 * They should not use reply directly and should return data or throw errors to be handled by the controllers.
 */
// Paginate joined rooms or private rooms function
const paginateJoinedRooms = async (app: FastifyInstance, userId: number, cursorRoomId?: number): Promise<Types.PaginateJoinedRoomsResponse> => {
  const limit: number = 20;

  // Get participant records with room info
  const items: Types.ParticipantWithRoom[] = await app.prisma.participant.findMany({
    where: {
      userId,
      leftAt: null,
      room: {
        isPrivate: false,
        isEmpty: false, // Exclude empty rooms (should not happen for private rooms but just in case)
      }
    },
    take: (limit + 1),
    skip: cursorRoomId ? 1 : 0,
    cursor: cursorRoomId ? { 
      userId_roomId: { userId, roomId: cursorRoomId }
    } : undefined,
    orderBy: [
      { lastActivityId: "desc" }, // chronologic sort with Redis-like id
      { roomId: "desc" }
    ],
    select: {
      unreadCount: true,
      room: true
    },
    distinct: ["roomId"] // Ensure distinct rooms in case of multiple participant records (e.g., rejoining)
  }); // Add as any if want to set ttl to prevent Typescript error

  // Map rooms to desired format and filter
  const filteredRooms: Types.FilteredRoom[] = (await Promise.all(items.map(async (item: Types.ParticipantWithRoom) => {
    if (!item.room) {
      return null;
    }

    return {
      id: item.room.id,
      topic: item.room.topic,
      createdAt: item.room.createdAt,
      unreadCount: item.unreadCount,
      connectedCount: await getConnectedUsers(app, `room:${item.room.id}`) // Get the number of connected users in the room
    };
  }))).filter((room: Types.FilteredRoom | null): room is Types.FilteredRoom => room !== null);
  
  // Filter out null values
  const hasMore: boolean = items.length > limit;
  const sliced: Types.FilteredRoom[] = hasMore ? filteredRooms.slice(0, limit) : filteredRooms;
  const nextCursor: number | null = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].id : null;

  return { rooms: sliced, nextCursor, hasMore };
};

// Paginate messages in room function
const paginateRoomMessages = async (app: FastifyInstance, userId: number, roomId: number, cursorMessageId?: string): Promise<Types.PaginateMessagesResponse> => {
  let limit: number = 20;
  let subtract: number = 0;

  let items: Types.MessageWithSenderAndRoom[] = [];
  if (!cursorMessageId) {
    limit = 50; // First load, get more items from Redis stream for better performance
    items = await app.redisStream.getLatestMessages(roomId, limit + 1); // Fetch one extra to check for more
  } else {
    // RETRIEVE MESSAGES (Pagination with Cursor)
    items = await app.prisma.message.findMany({
      where: { roomId: roomId, room: { isEmpty: false } },
      take: -(limit + 1), // Fetch one extra to check for more
      skip: cursorMessageId ? 1 : 0, // Skip the cursor itself if present
      cursor: { id: cursorMessageId },
      orderBy: { id: "asc" }, // Most recent first
      include: {
        sender: {
          select: { username: true, avatarUrl: true }
        },
        room: {
          select: { isPrivate: true }
        }
      }
    });
  }
  subtract = items.length > limit ? 1 : 0;

  let filteredMessages: Types.FilteredMessageIsPrivate[] = items.map((item: Types.MessageWithSenderAndRoom) => ({
    id: item.id,
    roomId: item.roomId,
    senderId: item.senderId,
    content: item.content,
    createdAt: item.createdAt,
    username: item.sender?.username ?? item.username,
    avatarUrl: item.sender?.avatarUrl ?? item.avatarUrl,
    isPrivate: item.room?.isPrivate ?? item.isPrivate
  }));

  app.log.info(filteredMessages);


  // loop in filteredMessages if is private to find a different id in the room
  let isPrivate: boolean = false;
  let otherUserId: number | null = null;
  if (filteredMessages.length > 0) {
    for (const item of filteredMessages) {
      if (item.senderId !== userId) {
        isPrivate = item.isPrivate ?? false;
        if (isPrivate) {
          otherUserId = item.senderId;
          break;
        }
      }
    }
  }
  // If the room is private, check if the sender is blocked by the user
  // and filter out messages from this sender if they were sent after the block
  if (isPrivate && otherUserId !== null) {
    const blocked: Blocked | null = await app.prisma.blocked.findUnique({
      where: { userId_blockedId: { userId, blockedId: otherUserId } }
    });
    if (blocked) {
      // Filter out messages from the blocked sender that were sent after the block was created
      filteredMessages = filteredMessages.map((item: Types.FilteredMessageIsPrivate) => {
        if (item.senderId === otherUserId) {
          if (item.createdAt && blocked.createdAt <= item.createdAt) {
            return null;
          }
        }
        return item;
      }).filter((item: Types.FilteredMessageIsPrivate | null): item is Types.FilteredMessageIsPrivate => item !== null);
    }
  }

  const hasMore: boolean = items.length > limit;
  // const sliced: Types.FilteredMessageIsPrivate[] = hasMore ? filteredMessages.slice(subtract, limit + subtract) : filteredMessages;
  
  let sliced: Types.FilteredMessageIsPrivate[] = [];
  if (cursorMessageId) {
    // For pagination with database, remove the first items if we have more than the limit to get the correct nextCursor
      sliced = hasMore ? filteredMessages.slice(subtract, limit + subtract) : filteredMessages;
  } else {
    // For redis stream remove the last items if we have more than the limit to get the correct nextCursor (as we fetch in ascending order)
      sliced = hasMore ? filteredMessages.slice(0, -subtract) : filteredMessages;
  }

  // As we fetched in ascending order, no need to reverse
  // nextCursor is the id of the first message in the sliced array if there are more items
  const nextCursor: string | null = hasMore && sliced.length > 0 ? sliced[cursorMessageId ? 0 : sliced.length - 1].id : null;

  if (cursorMessageId) {
    // As we fetched in ascending order, we need to reverse to have most recent messages at the end (for correct order in chat)
    sliced.reverse();
  }

  return { messages: sliced, nextCursor, hasMore };
};

// Paginate friends in a room function
const paginateFriends = async (app: FastifyInstance, userId: number, cursorFriendId?: number): Promise<Types.PaginateFriendsResponse> => {
  const limit: number = 20;

  // Get participants of the room with pagination
  const items: Types.ParticipantWithUserParticipantsRoomFriends[] = await app.prisma.participant.findMany({
    where: {
      roomId: 1, // Global room
      leftAt: null,
      userId: { not: userId }, // Self exlude 
      user: {
        OR: [
          { friends: { some: { friendId: userId } } },    // I am in their friend list
          { friendOf: { some: { userId: userId } } }     // they are in my friend list
        ],
        anonymized: false // Exclude anonymized users (deleted accounts)
      }
    },
    take: (limit + 1),
    skip: cursorFriendId ? 1 : 0,
    cursor: cursorFriendId ? { userId_roomId: { userId: cursorFriendId, roomId: 1 } } : undefined,
    orderBy: [
      { lastActivityId: "desc" }, // chronologic sort with Redis-like id
      { userId: "desc" }
    ],
    select: {
      userId: true,
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          avatarUrl: true,
          // Check if i blocked this user
          blockedBy: { where: { userId: userId } },
          // ✅ private Room + unreadCount of participant (me)
          friends: {
            where: { friendId: userId }, // other user has me in friend list
            select: {
              room: {
                select: {
                  id: true,
                  participants: {
                    where: { userId: userId, leftAt: null }, // My participant record in the DM
                    select: { unreadCount: true }
                  }
                }
              }
            }
          },
          friendOf: {
            where: { userId: userId }, // I have other user in friend list
            select: {
              room: {
                select: {
                  id: true,
                  participants: {
                    where: { userId: userId, leftAt: null }, // My participant record in the DM
                    select: { unreadCount: true }
                  }
                }
              }
            }
          }
        }
      }
    },
    distinct: ["userId"] // Ensure distinct users in case of multiple participant records (e.g., rejoining)
  });

  const users: Types.UserWithBlockedAndFriends[] = items.map((item: Types.ParticipantWithUserParticipantsRoomFriends) => item.user);

  const friendsIds: number[] = users.map(user => user.id);

  const statuses: string[] = await app.getStatuses(friendsIds);

  const filteredFriends: Types.FilteredUserOrFriend[] = users.map((user: Types.UserWithBlockedAndFriends, index: number) => {
    // Récupérer la room privée (via friends ou friendOf)

  // type FriendEntry =
  //   | {
  //       room?: {
  //         id: number;
  //         participants?: { unreadCount?: number }[];
  //       } | null;
  //     }
  //   | {
  //       userId: number;
  //       friendId: number;
  //       id: number;
  //       createdAt: Date;
  //       roomId: number;
  //     }
  //   | null
  //   | undefined;

    // type FriendEntry = {
    //   room?: {
    //     id: number;
    //     participants?: { unreadCount?: number }[];
    //   } | null;
    // } | null | undefined;

    const friendEntry: Types.FriendEntry = user.friends?.[0] ?? user.friendOf?.[0] ?? null;
    const roomId: number | null = friendEntry?.room?.id ?? null;
    const unreadCount: number = friendEntry?.room?.participants?.[0]?.unreadCount ?? 0;

    return {
      id: user.id,
      username: user.username,
      email: user.email,
      avatarUrl: user.avatarUrl,
      isBlocked: user.blockedBy.length > 0,
      status: statuses[index] || "offline",
      // ✅ common private room id with the user (if exists, otherwise null) and unreadCount for this room
      roomId,
      unreadCount
    };
  });

  const hasMore: boolean = items.length > limit;
  const sliced: Types.FilteredUserOrFriend[] = hasMore ? filteredFriends.slice(0, limit) : filteredFriends;
  const nextCursor: number | null = hasMore && sliced.length > 0 ? sliced[sliced.length - 1]?.id : null;

  return { friends: sliced, nextCursor, hasMore };
};

// Pagination of friendship requests (received)
const paginateFriendshipRequests = async (app: FastifyInstance, userId: number, cursorRequestId?: number): Promise<Types.PaginateFriendshipRequestsResponse> => {
  const limit: number = 20;

  // Get received requests with sender info and pagination
  const items: Types.RequestWithSender[] = await app.prisma.friendshipRequest.findMany({
    where: { receiverId: userId, status: "pending", sender: { anonymized: false } }, // Exclude requests from anonymized users (deleted accounts)
    include: {
      sender: {
        select: {
          id: true,
          username: true,
          avatarUrl: true
        }
      }
    },
    take: (limit + 1),
    skip: cursorRequestId ? 1 : 0,
    cursor: cursorRequestId ? { id: cursorRequestId } : undefined,
    orderBy: { id: "desc" }
  });

  const friendshipRequests: Types.SimpleFriendshipRequest[] = items.map((item: Types.RequestWithSender) => ({
    friendshipRequestId: item.id,
    senderUsername: item.sender.username,
    senderAvatarUrl: item.sender.avatarUrl
  }));

  const hasMore: boolean = items.length > limit;
  const sliced: Types.SimpleFriendshipRequest[] = hasMore ? friendshipRequests.slice(0, limit) : friendshipRequests;
  const nextCursor: number | null = hasMore && sliced.length > 0 ? sliced[sliced.length - 1]?.friendshipRequestId : null;

  return { friendshipRequests: sliced, nextCursor, hasMore };
};

// Paginate search rooms function (joined or not joined based on filter)
const paginateSearchRooms = async (app: FastifyInstance, userId: number, keyword: string, filter: string, cursorRoomId?: number): Promise<Types.PaginateSearchRoomsResponse> => {
  const limit: number = 20;

  const isJoinedFilter = filter === "joined";
  const roomItems: Types.RoomWithParticipantUnreadCount[] = await app.prisma.room.findMany({
    where: {
      topic: { contains: keyword },
      isPrivate: false,
      isEmpty: false,
      participants: isJoinedFilter ? { some: { userId, leftAt: null } } : { none: { userId, leftAt: null } }
    },
    take: limit + 1,
    skip: cursorRoomId ? 1 : 0,
    cursor: cursorRoomId ? { id: cursorRoomId } : undefined,
    select: {
      id: true,
      topic: true,
      createdAt: true,
      participants: {
        where: { userId, leftAt: null },
        select: { unreadCount: true }
      }
    },
    orderBy: { id: "asc" },
    distinct: ["id"]
  });
  
  const filteredRooms: Types.FilteredRoom[] = await Promise.all(roomItems.map(async (room: Types.RoomWithParticipantUnreadCount) => ({
    id: room.id,
    topic: room.topic,
    createdAt: room.createdAt,
    unreadCount: room.participants[0]?.unreadCount || 0,
    connectedCount: isJoinedFilter ? await getConnectedUsers(app, `room:${room.id}`) : 0 // Get the number of connected users in the room only for joined rooms (for performance optimization)
  })));

  const hasMore: boolean = filteredRooms.length > limit;
  const sliced: Types.FilteredRoom[] = hasMore ? filteredRooms.slice(0, limit) : filteredRooms;
  const nextCursor: number | null = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].id : null;

  return { rooms: sliced, nextCursor, hasMore };
};

// Paginate search users function with keyword and filter (friends or others)
const paginateSearchUsers = async (app: FastifyInstance, userId: number, keyword: string, filter: string, cursorUserId?: number): Promise<Types.PaginateSearchUsersResponse> => {
  const limit: number = 20;

  // Get friends id list
  const friends: { userId: number; friendId: number }[] = await app.prisma.friend.findMany({
    where: {
      OR: [
        { userId },
        { friendId: userId }
      ]
    },
    select: { userId: true, friendId: true }
  });

  const friendsIds: number[] = friends.map((f: { userId: number; friendId: number }) =>
    f.userId === userId ? f.friendId : f.userId);

  const userIdFilter: { in?: number[]; notIn?: number[] } = filter === "friends"
    ? { in: friendsIds }
    : { notIn: friendsIds };

  // 1. Get all in one shot
  const items: Types.ParticipantWithUserFriendOfBlockedBy[] = await app.prisma.participant.findMany({
    where: {
      userId: userIdFilter,
      leftAt: null,
      user: {
        username: {
          contains: keyword
        },
        id: { not: userId },
        anonymized: false // Exclude anonymized users (deleted accounts)
      }
    },
    // MODIFICATION: conditionnal logic for initial load without cursor or pagination with cursor
    // If no cursor (initial load), take N firsts.
    // If cursor, take N after the cursor.
    take: limit + 1,
    skip: cursorUserId ? 1 : 0,
    cursor: cursorUserId ? { userId_roomId: { userId: cursorUserId, roomId: 1 } } : undefined,
    select: {
      userId: true,
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          avatarUrl: true,
          blockedBy: { where: { userId: userId } },
          // ✅ private Room + unreadCount of participant (me)
          friends: {
            where: { friendId: userId }, // other user has me in friend list
            select: {
              room: {
                select: {
                  id: true,
                  participants: {
                    where: { userId: userId, leftAt: null }, // My participant record in the DM
                    select: { unreadCount: true }
                  }
                }
              }
            }
          },
          friendOf: {
            where: { userId: userId }, // I have other user in friend list
            select: {
              room: {
                select: {
                  id: true,
                  participants: {
                    where: { userId: userId, leftAt: null }, // My participant record in the DM
                    select: { unreadCount: true }
                  }
                }
              }
            }
          }
        }
      }
    },
    orderBy: { userId: "asc" },
    distinct: ["userId"] // Ensure distinct users in case of multiple participant records (e.g., rejoining)
  });

  const userIds: number[] = items.map((item: Types.ParticipantWithUserFriendOfBlockedBy) => item.userId);
  const statuses: string[] = await app.getStatuses(userIds);
  const isFriendsFilter: boolean = filter === "friends";

  // type FriendEntry =
  //   | {
  //       room?: {
  //         id: number;
  //         participants?: { unreadCount?: number }[];
  //       } | null;
  //     }
  //   | {
  //       userId: number;
  //       friendId: number;
  //       id: number;
  //       createdAt: Date;
  //       roomId: number;
  //     }
  //   | null
  //   | undefined;

  // type FriendEntry = {
  //   room?: {
  //     id: number;
  //     participants?: { unreadCount?: number }[];
  //   } | null;
  // } | null | undefined;

  const filteredUsers: Types.FilteredUserOrFriend[] = items.map((item, index) => {
    const isFriendUser: boolean = item.user.friends.length > 0 || item.user.friendOf.length > 0;
    const isBlockedUser: boolean = item.user.blockedBy.length > 0;
    const userStatus: string = statuses[index] || "offline";
    const friendEntry: Types.FriendEntry = item.user.friends?.[0] ?? item.user.friendOf?.[0] ?? null;

    let roomId: number | null = null;
    let unreadCount: number = 0;
    if (friendEntry && "room" in friendEntry && friendEntry.room && typeof friendEntry.room === "object" && "id" in friendEntry.room) {
      const room = friendEntry.room as { id: number; participants?: { unreadCount?: number }[] };
      roomId = room.id;
      unreadCount = room.participants?.[0]?.unreadCount ?? 0;
    }

    return {
      id: item.user.id,
      username: item.user.username,
      ...(isFriendsFilter && { email: item.user.email, roomId, unreadCount }), // Include email only for friends
      avatarUrl: item.user.avatarUrl,
      isBlocked: isBlockedUser,
      status: isFriendUser ? userStatus : "stateless"
    };
  }).filter((user: Types.FilteredUserOrFriend | null): user is Types.FilteredUserOrFriend => user !== null);

  let hasMore: boolean = items.length > limit;
  const sliced: Types.FilteredUserOrFriend[] = hasMore ? filteredUsers.slice(0, limit) : filteredUsers;
  const nextCursor: number | null = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].id : null;
  if (sliced.length === 0) {
    hasMore = false;
  }

  return { users: sliced, nextCursor, hasMore };
};

// Paginate search messages in room function
const paginateSearchMessages = async (app: FastifyInstance, roomId: number, keyword: string, cursorMessageId?: string): Promise<Types.PaginateSearchMessagesResponse> => {
  const limit: number = 20;

  // Search for messages in the room with content containing the query string (case-insensitive)
  const items: Types.MessageWithSender[] = await app.prisma.message.findMany({
    where: {
      roomId: roomId,
      content: {
        contains: keyword
      },
      room: {
        isEmpty: false // Exclude messages from empty rooms
      }
    },
    // MODIFICATION: conditionnal logic for initial load without cursor or pagination with cursor
    // If no cursor (initial load), take N lasts (positive take).
    // If cursor, take N after the cursor.
    take: limit + 1,
    skip: cursorMessageId ? 1 : 0,
    cursor: cursorMessageId ? { id: cursorMessageId } : undefined,
    include: {
      sender: {
        select: { username: true, avatarUrl: true }
      }
    },
    orderBy: { id: "asc" } // Most recent last, or by createdAt: desc, if you prefer
  });

  // Map messages to desired format
  const filteredMessages: Types.FilteredMessage[] = items.map((item: Types.MessageWithSender) => ({
    id: item.id,
    roomId: item.roomId,
    senderId: item.senderId,
    content: item.content,
    createdAt: item.createdAt,
    username: item.sender.username,
    avatarUrl: item.sender.avatarUrl
  }));

  const hasMore: boolean = items.length > limit;
  const sliced: Types.FilteredMessage[] = hasMore ? filteredMessages.slice(0, limit) : filteredMessages;
  const nextCursor: string | null = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].id : null;

  return { messages: sliced, nextCursor, hasMore };
};


/** 
 * Controllers
 * Each controller should return an object with { statusCode, message, data }
 * and not use reply directly to allow centralized response handling.
 */
// Profile update handler
export async function updateProfile(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  
  // We use parts() to iterate over fields and the file
  const parts: AsyncIterable<MultipartValue | MultipartFile> = request.parts();
  // 1. To store text fields
  const fields: Record<string, string> = {};
  // 2. Initialization of the validator
  const validator: FileValidator = new FileValidator();
  // 3. Avatar file path to record in database if needed
  let filepath: string | undefined = undefined;

  try {
    // Process parts
    for await (const part of parts) {
      if (part.type === "file") {
        // Ignore file fields with no filename
        if (!part.filename)
          continue;
        // IMPORTANT: We must process the file IMMEDIATELY here to avoid blocking the stream
        // Validation
        const filename: Types.ValidationResult = validator.filename(part.filename);
        try {
          // We must consume the stream to avoid crashing the request, 
          // even if we return an error afterwards.
          var buffer: Buffer = await part.toBuffer();
          // Security check on content
          const content: Types.ValidationResult = await validator.imageContent(buffer);
          if (!filename.valid || !content.valid) {
            const invalid: Types.ValidationResult = !filename.valid ? filename : content;
            const type: string = !filename.valid ? "file" : "image";
            // return reply.badRequest(`Invalid ${type} uploaded: ${invalid.errors.join(', ')}.`);
            return { statusCode: 400, message: `Invalid ${type} uploaded: ${invalid.errors.join(', ')}.`, data: null };
          }
        } catch (error: any) {
          // return reply.internalServerError("Failed to process uploaded file.");
          return { statusCode: 500, message: "Failed to process uploaded file.", data: null };
        }
        // Generation of the unique name
        const type: { ext: string, mime: string } | undefined = await fileTypeFromBuffer(buffer);
        var ext: string = part.filename.substring(part.filename.lastIndexOf('.'));
        ext = type ? `.${type.ext}` : `.${ext}`;
        const uniqueFilename: string = `${uuidv7()}${ext}`;
        // const uniqueFilename: string = `${uuidv7()}.png`; // We convert everything to PNG
        filepath = path.join(process.env.UPLOADS_PATH!, uniqueFilename);
        
        // Saving (Consuming the stream)
        try {
          // Transformation to square resized image 
          const image: Buffer = await validator.resizeToSquareKeepType(buffer, 175, 85);
          // Write to disk
          // Maybe use another path in server (here, /data/uploads/, not in /data/src/)
          await writeFile(filepath, image);
        } catch (error: any) {
          // app.log.error(error, "error saving file");
          // return reply.internalServerError("Failed to save file.");
          return { statusCode: 500, message: "Failed to save file.", data: null };
        }

      } else {
        // Management of text fields
        fields[part.fieldname] = part.value as string;
      }
    }
    // At this point, everything is read and saved
    const { username, password, passwordConfirm, twoFA } = fields;
    // Validate inputs

    // Validate using AJV schema
    if (!validateUpdateProfile({ username, password, passwordConfirm, twoFA: twoFA === "true" || twoFA === "1" })) {
      // If file was uploaded, delete it
      if (filepath)
        await unlink(filepath);

      // app.log.info(validateUpdateProfile.errors, `Profile update validation failed`);
      return { statusCode: 400, message: validateUpdateProfile.errors?.[0]?.message ?? "Invalid input", data: null };
    }

    // Handle 2FA, save image filename if uploaded, etc.
    // Standard of current security salts
    const saltRounds = 10;
    const data: Types.UpdateProfile = {};
    // Prepare data for update
    if (username)
      data.username = username;
    if (password)
      data.password = await bcrypt.hash(password, saltRounds);
    if (twoFA !== undefined)
      data.twoFA = twoFA === "true" || twoFA === "1";
    if (filepath)
      data.avatarUrl = path.basename(filepath);

    const prevUser: User | null = await app.prisma.user.findUnique({
      where: { id: userId }
    });
    // Update user in database
    const user: User | null = await app.prisma.user.update({
      where: { id: userId },
      data
    });
    // If update failed no user returned
    if (!prevUser || !user) {
      if (filepath)
        await unlink(filepath);
      return { statusCode: 500, message: "Failed to update profile.", data: null };
    }
    // If previous avatar exists and new one uploaded, delete old file
    if (prevUser.avatarUrl && filepath) {
      if (prevUser.avatarUrl !== "default.png")
        await unlink(path.join(process.env.UPLOADS_PATH!, prevUser.avatarUrl));
    }

    // Notify room about profile update
    if (prevUser.username !== user.username || prevUser.avatarUrl !== user.avatarUrl) {
      // await app.io.emit("user_profile_updated", { userId: user.id, username: user.username, avatarUrl: user.avatarUrl });
      await app.io.except(`user:${userId}`).emit("update_user", { id: user.id, username: user.username, avatarUrl: user.avatarUrl });
      await app.redisStream.updateUserProfile(user);
    }

    return { statusCode: 200, message: `Your account successfully updated.${data.twoFA ? " Next sign-in will be protected by 2FA." : ""}`, data: user };
  } catch (error: any) {
    // app.log.error(error, "Profile update error");
    // If file was uploaded, delete it
    if (filepath)
      await unlink(filepath).catch(() => {});
    // Prisma error
    if (error.code && error.name && error.name.startsWith("PrismaClient")) {
      if (error.code === "P2002") {
        // return reply.conflict(`This ${error.meta.target[0]} is already used.`);
        return { statusCode: 409, message: `This ${error.meta.target[0]} is already used.`, data: null };
      }
      // return reply.badRequest("A database error occurred. Please try again later.");
      return { statusCode: 400, message: "A database error occurred. Please try again later.", data: null };
    }
    // Other error
    // return reply.internalServerError("Internal server error. Please try again later.");
    return { statusCode: 500, message: "Internal server error. Please try again later.", data: null };
  }
}

// API Key generation handler
export async function setApiKey(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { reset } = request.body as Types.ApiKeyAction;

  try {    // Generate a new API key (you can use a more secure generation method if needed)
    const apiKey: string | null = !reset ? uuidv7().replace(/-/g, '') : null; // Simple unique key, consider using a more secure method for production
    // Save the API key in the database
    const user: User | null = await app.prisma.user.update({
      where: { id: userId },
      data: { apiKey }
    });
    if (!user) {
      return { statusCode: 500, message: "Failed to generate API key.", data: null };
    }
    app.redisStream.updateUserProfile(user); // Update Redis cache with new API key (if needed for any reason, e.g., if you want to invalidate existing sessions using the old API key)
    return { statusCode: 200, message: `${reset ? " API key has been reset." : " API key generated successfully."}`, data: { apiKey } };
  } catch (error: any) {
    // app.log.error(error, "API key generation error");
    // Prisma error
    if (error.code && error.name && error.name.startsWith("PrismaClient")) {
      return { statusCode: 400, message: "A database error occurred. Please try again later.", data: null };
    }
    // Other error
    return { statusCode: 500, message: "Internal server error. Please try again later.", data: null };
  }
}

// Anonymize account handler
export async function anonymize(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { anonymize } = request.body as Types.AnonymizeAccount;
  const { session: token } = request.cookies as { session?: string };

  // 1. Anonymize account in database
  try {
    // Here can update account message in database
    if (anonymize) {
      // Get user data to delete avatar and anonymize
      const user: User | null = await app.prisma.user.findUnique({
        where: { id: userId, anonymized: false }
      });
      if (!user) {
        return { statusCode: 404, message: "User not found.", data: null };
      }
      const { anonymous, userRooms, friendshipRequests }: Types.AnonymiseResults = await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<Types.AnonymiseResults> => {
        // Update all messages sent by the user to "User anonymized."
        await transaction.message.updateMany({
          where: { senderId: user.id },
          data: { content: "User anonymized." }
        });

        // Get all messages sent by the user to delete them from Redis Streams,
        // we need message IDs and room IDs to delete them from the correct streams,
        // we can do this before anonymizing the user
        // because we only need senderId which is not modified by anonymization
        const userMessages: { roomId: number, id: string }[] = await transaction.message.findMany({
            where: { senderId: user.id },
            select: { id: true, roomId: true }
        });
        const messagesToDelete: { roomId: number, messageId: string }[] = userMessages.map((msg: { roomId: number, id: string }) => ({ roomId: msg.roomId, messageId: msg.id }));

        // Delete messages from Redis Streams in batch using pipeline
        if (messagesToDelete.length > 0) {
          const pipeline = app.redis.multi();
          const messagesByRoom: Record<number, string[]> = {};

          // Group message IDs by room
          for (const { roomId, messageId } of messagesToDelete) {
            if (!messagesByRoom[roomId]) {
              messagesByRoom[roomId] = [];
            }
            messagesByRoom[roomId].push(messageId);
          }

          // Add XDEL commands to the pipeline for each room
          for (const roomId in messagesByRoom) {
            const roomStream = `room:${roomId}:stream`;
            // pipeline.xDel(roomStream, ...messagesByRoom[roomId]);
            pipeline.xDel(roomStream, messagesByRoom[roomId]);
          }
          await pipeline.exec();
        }

        // Remove user from Redis presence tracking
        const userRoom: string = `user:${userId}`;
        const userSockets: string = `${userRoom}:sockets`;
        await app.redis.del(userSockets);
        const userPresence: string = `${userRoom}:presence`;
        await app.redis.del(userPresence);

        if (user.avatarUrl && user.avatarUrl !== "default.png") {
          await unlink(path.join(process.env.UPLOADS_PATH!, user.avatarUrl));
        }
        // 3. Create an anonymous username
        const uuid: string = `${uuidv7().slice(0, 8)}`;
        // maybe check uniqueness in database but very low chance of collision
        // 4. Anonymize user data
        const anonymous: User | null = await transaction.user.update({
          where: { id: user.id },
          data: {
            username: `${uuid}`,
            email: `${uuid}@anonymous.com`,
            avatarUrl: "default.png",
            password: "",
            twoFA: false,
            validated: true, // do not put false because cleanup will try to remove it 
            apiKey: null,
            anonymized: true
          }
        });

        // We need to update private rooms where the user is participant but not the only one,
        // to avoid showing anonymized user as participant in these rooms,
        // we set them as empty to trigger cleanup of participations in empty rooms
        // by the cleanup job
        const privateRooms: { id: number, topic: string | null }[] = await transaction.room.findMany({
          where: {
            isEmpty: false,
            isPrivate: true,
            participants: {
              some: { userId: user.id, leftAt: null } // only consider participations where the user has not left, to avoid modifying rooms where the user is already not active
            }
          },
          select: { id: true, topic: true }
        });
        
        await Promise.all(
          privateRooms.map(room =>
            transaction.room.update({
              where: { id: room.id },
              data: { isEmpty: true, topic: `${room.topic}-${uuidv7()}` }
            })
          )
        );

        // Update rooms where user is the only participant to be empty
        // This prevents orphan rooms and allows cleanup job to remove participations in empty rooms
        // Instead of deleting rooms, we set them as empty to keep the history for other participants and trigger cleanup of participations in empty rooms by the cleanup job
        const rooms: { id: number, topic: string | null }[] = await transaction.room.findMany({
          where: {
            isEmpty: false,
            id: { not: 1 }, // Exclude global room (id = 1)
            participants: {
              every: { userId: user.id }
            }
          },
          select: { id: true, topic: true }
        });

        await Promise.all(
          rooms.map(room =>
            transaction.room.update({
              where: { id: room.id },
              data: { isEmpty: true, topic: `${room.topic}-${uuidv7()}` }
            })
          )
        );

        // Get all rooms where the user is participant to send profile update after transaction
        const userRooms: number[] = rooms.map((room: { id: number }) => room.id);

        // Set leftAt for all participations of the user to update presence and remove them from rooms, this will also trigger deletion of participations in empty rooms by the cleanup job
        await transaction.participant.updateMany({
          where: {
            userId: user.id,
          },
          data: { leftAt: new Date() }
        });
        // Get all friendship requests sent by the user, to delete them
        const friendshipRequests: FriendshipRequest[] = await transaction.friendshipRequest.findMany({
          where: {senderId: user.id },
        });
        return { anonymous, userRooms, friendshipRequests };
      });
      if (!anonymous) {
        return { statusCode: 500, message: "An error occurred while anonymizing the account. Please contact support.", data: null };
      }
      // 5. Delete session and session cookie, then return success
      deleteSession(app, token);
      deleteSessionCookie(reply);

      // Notify users with pending friendship requests from the anonymized user,
      // this will trigger frontend to remove these requests
      friendshipRequests.forEach(async (request: FriendshipRequest) => {
          await app.io.to(`user:${request.receiverId}`).emit("friendship_request_removed", { requestId: request.id, senderId: anonymous.id });
      });

      await app.io.except(`user:${anonymous.id}`).emit("remove_user_n_rooms", { userId: anonymous.id, roomIds: userRooms });

      // 7. Disconnect websockets of the user, websocket disconnection will update presence status (user:{id}:presence)
      await app.io.in(`user:${anonymous.id}`).disconnectSockets();

      app.redis.del(`user:${anonymous.id}:profile`); // delete cached profile in Redis
      app.redis.del(`user:${anonymous.id}:presence`); // delete presence data in Redis

      return { statusCode: 201, message: "Your account has been anonymized.", data: null };
    }
    return { statusCode: 400, message: "Anonymize confirmation not provided.", data: null };
  } catch (error: any) {
    app.log.error(error, "Anonymization error");
    return { statusCode: 500, message: "An error occurred while anonymizing the account. Please contact support.", data: null };
  }
}

// Sign up handler
export async function signUp(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  let { username, email, password } = request.body as Types.SignUp;
  let signupToken: string = "";
  let signupKey: string = "";
  let newUser: User | undefined = undefined;

  try {
    email = email.toLowerCase();
    // Here can check in database and create user
    // Standard of current security
    const saltRounds: number = 10;
    const hashedByBcrypt: string = await bcrypt.hash(password, saltRounds);
    // Now you can use it in Prisma
    newUser = await app.prisma.user.create({
      data: { 
        username,
        email, 
        password: hashedByBcrypt, // Password stored is now unreadable
        avatarUrl: "default.png"
      }
    });
    if (!newUser) {
      return { statusCode: 500, message: "Failed to create user.", data: null };
    }
    // Generate a 5 minutes temporary token for email confirmation of signup
    signupToken = jwt.sign({ userId: newUser.id }, process.env.JWT_SECRET!, { expiresIn: "12h" });
    signupKey = `user:${newUser.id}:signup_token`;
  } catch (error: any) {
    // app.log.error(error, "Signup error");
    if (newUser && newUser.id) {
      await app.prisma.user.delete({
        where: { id: newUser.id }
      }).catch(() => {});
    }
    // Prisma error
    if (error.code && error.name && error.name.startsWith("PrismaClient")) {
      if (error.code === "P2002") {
        return { statusCode: 409, message: `This ${error.meta.target[0]} is already used.`, data: null };
      }
      return { statusCode: 400, message: "A database error occurred. Please try again later.", data: null };
    }
    // bcrypt error
    if (error instanceof Error && error.message && error.message.toLowerCase().includes("bcrypt")) {
      return { statusCode: 500, message: "Internal server error. Please try again later.", data: null };
    }
    return { statusCode: 500, message: "Internal server error. Please contact support.", data: null };
  }

  // 2. Configure token and send confirmation email
  try {
    // Store token in Redis with expiration using multi for performance
    const multi = app.redis.multi();
    multi.hSet(signupKey, "token", signupToken); // store token
    multi.expire(signupKey, 12 * 60 * 60); // 12 hours
    await multi.exec();
    // Prepare email
    const host = request.hostname || request.headers.host;
    const recipient: string = newUser.email;
    const subject: string = 'Signup Confirmation';
    const text: string = `Hello,\n\n` +
                          `Validate your account. Please use the following link to complete the sign-up:\n\n` +
                          `https://${host}:4443/validate-account?token=${signupToken}\n\n` +
                          `This link will expire in 12 hours.\n` +
                          `If you did not request this setup, please ignore this email.\n\n` +
                          `Best regards,\n` +
                          `The Support Team`;
    // Send the email
    try {
      await app.sendMail(recipient, subject, text, process.env.GMAIL_USER!);
      // For testing purposes, log the code instead of sending email
      app.log.info(`Signup confirmation email link: https://${host}:4443/validate-account?token=${signupToken}`);
    } catch (error: any) {
      // app.log.error(error, "Error sending signup confirmation email");
      app.redis.del(signupKey);
      // Delete the user from database
      await app.prisma.user.delete({
        where: { id: newUser.id }
      }).catch(() => {});
      return { statusCode: 500, message: "Failed to send sign up confirmation email.", data: null };
    }

    return { statusCode: 201, message: "Your account has been created, you can now validate your account using the link sent to your email.", data: { userId: newUser.id, email: newUser.email, username: newUser.username } };
  } catch (error: any) {
    // app.log.error(error, "Error during signup token storage or email sending");
    await app.prisma.user.delete({
      where: { id: newUser.id }
    }).catch(() => {});
    app.redis.del(signupKey);
    // Other error
    return { statusCode: 500, message: "Internal server error, please contact support.", data: null };
  }
}

// Validate account handler
export async function validateAccount(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  const { token } = request.body as Types.ValidateAccount;
  let userId: number;

  try {
    // Verify JWT and extract payload
    const payload: Types.JWTPayload = jwt.verify(token, process.env.JWT_SECRET!);
    if (typeof payload === "string") {
      return reply.badRequest("Cookie is invalid or corrupted.");
    }
    // Assign userId
    userId = payload.userId;

  } catch (error: any) {
    return reply.badRequest("Bad link.");
  }
  // Validate token and validate account
  try {
    // Get token from Redis
    const signupKey: string = `user:${userId}:signup_token`;
    const trueToken: string | null = await app.redis.hGet(signupKey, "token");
    if (!trueToken || trueToken !== token) {
      return { statusCode: 400, message: "Expired link or nonexistent.", data: null };
    }
    const user: User | null = await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<User | null> => {
      // Update user as validated in database
      const user: User | null = await transaction.user.update({
        where: { id: userId },
        data: { validated: true }
      });
      // Add user to global room
      await transaction.participant.create({
        data: {
          userId,
          roomId: 1 // global room
        }
      });
      return user;
    });
    if (!user) {
      return { statusCode: 500, message: "Failed to validate account.", data: null };
    }

    // Delete token code
    await app.redis.del(signupKey);

    // No need to notify room about profile update on validation
    // await app.io.emit("user_profile_updated", { userId: user.id, username: user.username, avatarUrl: user.avatarUrl });
    return { statusCode: 200, message: "Your account has been validated.", data: null };
  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error, please contact support.", data: null };
  }
}

// Sign in handler
export async function signIn(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  const { identifier, password } = request.body as Types.SignIn;
  let user: User | null = null;
  let codeKey: string = "";
  let attemptKey: string = "";

  try {
    // 1. Here can check user in database by email
    user = await app.prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier.toLowerCase() },
          { username: identifier }
        ],
        anonymized: false
      }
    });
    // If user is null, compare the password with a fake hash to simulate computation time
    const storedHash: string = user ? user.password : "$2b$10$fakehashfakehashfakehashfakehashfakehash"; 
    const passwordMatch: boolean = await bcrypt.compare(password, storedHash);

    // 2. If no user or password doesn't match
    if (!user || !passwordMatch) {
      return { statusCode: 401, message: "Bad credentials.", data: null };
    }
    // 3. Check if account is validated
    if (!user.validated) {
      return { statusCode: 403, message: "Validate your account first. If you haven't received the validation email, please check your spam folder or contact support.", data: null };
    }
    // 4. If 2FA enabled, generate code, store in Redis, send email
    codeKey = `user:${user.id}:2fa_code`;
    attemptKey = `user:${user.id}:2fa_attempts`;
  } catch (error: any) {
    // app.log.error(error, "Signin error");
    // Prisma error
    if (error.code && error.name && error.name.startsWith("PrismaClient")) {
      return { statusCode: 400, message: "A database error occurred. Please try again later.", data: null };
    }
    return { statusCode: 500, message: "Internal server error. Please contact support.", data: null };
  }
  // 2. Handle 2FA or create session directly
  try {
    // 1. Handle 2FA
    if (user.twoFA) {
      const twoFACode: string = Math.floor(100000 + Math.random() * 900000).toString();
      // Store code and reset attempts in Redis using multi for performance
      const multi = app.redis.multi();
      multi.hSet(codeKey, "code", twoFACode), // store code
      multi.expire(codeKey, 300), // 5 minutes
      multi.hSet(attemptKey, "count", 0), // reset attempts
      multi.expire(attemptKey, 300), // 5 minutes
      await multi.exec();
      // Prepare email
      const recipient: string = user.email;
      const subject: string = 'Two Factor Authentication (2FA)';
      const text: string = `Hello,\n\n` +
                            `Two Factor Authentication (2FA) is enabled. Please use the following code to complete the sign-in:\n\n` +
                            `${twoFACode}\n\n` +
                            `This code will expire in 5 minutes.\n` +
                            `If you did not request this setup, please ignore this email.\n\n` +
                            `Best regards,\n` +
                            `The Support Team`;
      // Send the email
      try {
        await app.sendMail(recipient, subject, text, process.env.GMAIL_USER!);
        // For testing purposes, log the code instead of sending email
        app.log.info(`2FA code for user: ${twoFACode}`);
      } catch (error: any) {
        const multi = app.redis.multi();
        multi.del(codeKey);
        multi.del(attemptKey);
        await multi.exec();
        return reply.internalServerError("Failed to send 2FA setup email.");
      }

      // Generate a temporary token for 2FA verification of signin (5 minutes + 10 seconds margin)
      const token: string = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!, { expiresIn: "310s" });
      // Set temporary auth cookie
      setCookie("temp_auth_id", true, token, 300, reply);
      return { statusCode: 200, message: "Two Factor Authentication (2FA) is enabled. Please complete 2FA to sign in.", data: { needTwoFA: user.twoFA } };
    }
    // 2. If no 2FA, create session directly
    try {
      // Here we create a session without 2FA
      const token: string = await createSession(app, user.id);
      // we add HttpOnly cookie containing the token to the response
      setSessionCookie(token, reply);
    } catch (error: any) {
      const multi = app.redis.multi();
      multi.del(codeKey);
      multi.del(attemptKey);
      await multi.exec();
      return { statusCode: 500, message: "Failed to create session.", data: null };
    }

    app.redisStream.updateUserProfile(user);
    return { statusCode: 200, message: "You have signed in.", data: null };
  } catch (error: any) {
    // app.log.error(error, "Signin error");
    const multi = app.redis.multi();
    multi.del(codeKey);
    multi.del(attemptKey);
    await multi.exec();
    // Others errors session or redis
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// OAuth callback handler
export async function oauthVerify(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  let user: User | null = null;
  const { code } = request.body as Types.VerifyOauth;

  try {
    // Exchange code for access_token
    const params = new URLSearchParams();
    params.append("grant_type", "authorization_code");
    params.append("client_id", process.env.FORTY_TWO_CLIENT_ID!);
    params.append("client_secret", process.env.FORTY_TWO_CLIENT_SECRET!);
    params.append("code", code);
    params.append("redirect_uri", process.env.FORTY_TWO_REDIRECT_URI!);
    // Exchanging code for access token
    const tokenResponse: Response = await fetch("https://api.intra.42.fr/oauth/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params
    });
    // Check if token exchange was successful
    if (!tokenResponse.ok) {
      return reply.internalServerError("Failed to exchange code for access token.");
    }
    // Extract access token from response
    const tokenData: Types.OAuthTokenResponse = await tokenResponse.json();
    const accessToken: string = tokenData.access_token;
    // Fetch user info from 42 API
    const userResponse: Response = await fetch("https://api.intra.42.fr/v2/me", {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    // Check if user info fetch was successful
    if (!userResponse.ok) {
      return reply.internalServerError("Failed to fetch user info from 42.");
    }

    // Extract user info from response
    let userInfo: { avatarUrl: string; email: string; login: string; image: { versions: { small: string } } } = await userResponse.json();

    app.log.info(userInfo, "OAuth user info");

    // Here, connect or create user in your DB
    user = await app.prisma.user.findUnique({ where: { email: userInfo.email } });
    if (!user) {
      userInfo.avatarUrl = "default.png";
      if (userInfo.image.versions.small) {
        try {
          const avatarResponse: Response = await fetch(userInfo.image.versions.small);
          if (avatarResponse.ok) {
            const buffer: Buffer = Buffer.from(await avatarResponse.arrayBuffer());
            const type:{ ext: string, mime: string } | undefined = await fileTypeFromBuffer(buffer);
            const ext: string = type ? `.${type.ext}` : ".png";
            const uniqueFilename: string = `${uuidv7()}${ext}`;
            const filepath: string = path.join(process.env.UPLOADS_PATH!, uniqueFilename);
            await writeFile(filepath, buffer);
            userInfo.avatarUrl = uniqueFilename;
          }
        } catch (error) {
          // Ignore error, avatarUrl remains "default.png"
          app.log.error(error, "Avatar image save failed, using default avatar");
        }
      }
      user = await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<User | null> => {
        const user: User | null = await transaction.user.create({
          data: {
            username: userInfo.login,
            email: userInfo.email,
            password: "", // No password for OAuth users
            avatarUrl: userInfo.avatarUrl, // Save only the filename in the DB
            twoFA: false,
            validated: true
          }
        });
        if (!user)
          return null;
        await transaction.participant.create({
          data: {
            userId: user.id,
            roomId: 1 // global room
          }
        });
        return user;
      });
    } else {
      app.log.info(`User already exists, logging in: ${user.username}`);
    }
    if (!user) {
      return reply.internalServerError("Failed to create or retrieve user.");
    }

    // Create session and set cookie
    const token: string = await createSession(app, user.id);
    setSessionCookie(token, reply);

    const recipient: string = user.email;
    const subject: string = "New Sign-in to Your Account";
    const text: string = `Hello ${user.username},\n\nYou have successfully logged in to your account using 42 OAuth at ${new Date().toLocaleString()}, you can set a new password in your profile settings or click forgot password in the next 12 hours.\nIf this was not you, please secure your account immediately.\n\nBest regards,\nTranscendence Team`;
    // Send welcome email with login details and security advice
    await app.sendMail(recipient, subject, text, process.env.GMAIL_USER!);

    await app.redisStream.updateUserProfile(user);
    // Redirect to chat or dashboard
    return reply.ok(`OAuth successful, welcome ${user.username}. Redirecting to your profile...`); // can send data for frontend to decide where to redirect
  } catch (error: any) {
    // app.log.error(error, "OAuth error");
    if (user && user.id) {
      await app.prisma.user.delete({
        where: { id: user.id }
      }).catch(() => {});
      await app.prisma.participant.delete({
        where: { userId: user.id, roomId: 1 }
      }).catch(() => {});
      // Remove session if created
    }
    return reply.internalServerError("OAuth failed.");
  }
}

// 2FA verification handler
export async function twoFAVerify(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  try {
    const { code } = request.body as Types.TwoFAValidate;
    const { temp_auth_id: token } = request.cookies as { temp_auth_id?: string };
    if (!token) {
      return { statusCode: 400, message: "Temporary authentication missing.", data: null };
    }
    let payload: Types.JWTPayload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET!);
      if (typeof payload === "string") {
        return { statusCode: 400, message: "Cookie is invalid or corrupted.", data: null };
      }
    } catch {
      return { statusCode: 400, message: "Cookie is invalid or corrupted.", data: null };
    }
    const userId: number = payload.userId;

    const user: User | null = await app.prisma.user.findUnique({ where: { id: userId, anonymized: false } });
    if (!user) {
      return { statusCode: 404, message: "User not found.", data: null };
    }
    const codeKey: string = `user:${user.id}:2fa_code`;
    const attemptKey: string = `user:${user.id}:2fa_attempts`;
    const MAX_ATTEMPTS: number = 3;
    // Check if the code still exists
    const trueCode: string | null = await app.redis.hGet(codeKey, "code");
    if (!trueCode) {
      return { statusCode: 401, message: "Expired code or nonexistent.", data: null };
    }
    // Check code match
    if (code !== trueCode) {
      let attempts: number = await app.redis.hIncrBy(attemptKey, "count", 1);
      // We set a TTL on the attempt counter if it has just been created
      if (attempts === 1) {
        await app.redis.expire(attemptKey, 300);
      }
      if (attempts >= MAX_ATTEMPTS) {
        // Maximum security: we delete the code and the counter
        const multi = app.redis.multi();
        multi.del(codeKey);
        multi.del(attemptKey);
        await multi.exec();
        return { statusCode: 403, message: "Too many attempts. Your code has been invalidated.", data: null };
      }
      const remaining = MAX_ATTEMPTS - attempts;
      return { statusCode: 401, message: `Incorrect code. You have ${remaining} attempt(s) left.`, data: null };
    }

    // Code is correct, create session and clean Redis keys
    const multi = app.redis.multi();
    multi.del(codeKey);
    multi.del(attemptKey);
    await multi.exec();
    // Create session
    const sessionToken: string = await createSession(app, user.id);
    setSessionCookie(sessionToken, reply);
    // Delete temporary auth cookie
    setCookie("temp_auth_id", true, "", 0, reply);
    // Update user profile in Redis hash for quick access in other services (like websocket service) without querying the database, this will also trigger update of profile in websocket service cache and emit profile update to rooms
    await app.redisStream.updateUserProfile(user);

    return { statusCode: 200, message: "You have been authenticated.", data: null };
  } catch (error: any) {
    // app.log.error(error, "2FA session creation error");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Forgot password handler
export async function forgotPassword(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  const { email } = request.body as Types.ForgotPassword;

  const host = request.hostname || request.headers.host;
  // 1. Here can check in database and send reset email
  const token: string = uuidv7();
  const recipient: string = email;
  const subject: string = 'Password Reset Request';
  const text: string = `Hello,\n\n` +
                        `You have requested to reset your password. Please click the link below to proceed:\n\n` +
                        `https://${host}:4443/reset-password?token=${token}\n\n` +
                        `This link will expire in 10 minutes.\n` +
                        `If you did not request this reset, please ignore this email.\n\n` +
                        `Best regards,\n` +
                        `The Support Team`;
  // 2. Check if user exists
  try {
    const user: User | null = await app.prisma.user.findUnique({
      where: { email, anonymized: false }
    });
    if (!user) {
      return { statusCode: 200, message: "If an account with that email exists, reset instructions will be sent.", data: null };
    }
    if (!user.validated) {
      return { statusCode: 403, message: "Validate your account first. If you haven't received the validation email, please check your spam folder or contact support.", data: null };
    }
    // Create password reset token
    const create: PasswordResetToken | null = await app.prisma.passwordResetToken.create({
      data: {
        token,
        userId: user.id,
        expiresAt: new Date(Date.now() + (10*60*1000)) // 10 minutes from now
      }
    });
    if (!create) {
      return { statusCode: 500, message: "Failed to create password reset token.", data: null };
    }
    // // For a local file (synchronously)
    // const filePath = './package-lock.json';
    // const content = readFileSync(filePath); // content is a Buffer

    // // To use it in the attachment:
    // const attachment = {
    //   filename: 'package-lock.json',
    //   contentType: 'application/json',
    //   content: content // or content: content.toString('base64') if needed
    // };

    // Send the email with optional attachment
    await app.sendMail(recipient, subject, text, process.env.GMAIL_USER!);
    // For testing purposes, log the reset link instead of sending email
    app.log.info(`Password reset email link: https://${host}:4443/reset-password?token=${token}`);
    return { statusCode: 200, message: "Reset instructions email sent.", data: null };
  } catch (error: any) {
    // app.log.error(error, "Error sending password reset email");
    // Gmail The gmail object (oauth2Client) handles the renewal of the ACCESS_TOKEN here
    // If the renewal fails (GMAIL_REFRESH_TOKEN revoked), the error is returned here.
    return { statusCode: 500, message: "Failed to send reset instructions email.", data: null };
  }
}

// Password reset handler
export async function resetPassword(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  const { token, password } = request.body as Types.ResetPassword;

  // 1. Check token presence
  if (!token) {
    return { statusCode: 400, message: "Token is required.", data: null };
  }
  // 2. Validate token and reset password
  try {
    const record: PasswordResetToken | null = await app.prisma.passwordResetToken.findUnique({
      where: { token }
    });
    // Check if token exists and is not expired
    if (!record || record.expiresAt < new Date()) {
      return { statusCode: 400, message: "Invalid or expired token.", data: null };
    }
    // Standard of current security salts
    const saltRounds: number = 10;
    // Hash the new password
    const hashedByBcrypt: string = await bcrypt.hash(password, saltRounds);
    // Now you can update password
    await app.prisma.user.update({
      where: { id: record.userId },
      data: { password: hashedByBcrypt }
    });
    // Delete the used token
    const deleted: PasswordResetToken | null = await app.prisma.passwordResetToken.delete({
      where: { id: record.id }
    });
    // Check if deletion was successful
    if (!deleted) {
      return { statusCode: 500, message: "Failed to validate token.", data: null };
    }
    // Token is valid, proceed with password reset logic
    return { statusCode: 200, message: "Your password has been reset.", data: null };
  } catch (error: any) {
    return { statusCode: 500, message: "Failed to reset password.", data: null };
  }
}

// Sign out handler
export async function signOut(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const token: string | undefined = request.cookies.session;

  try {
    // delete session in Redis
    deleteSession(app, token);
    // Delete session cookie
    deleteSessionCookie(reply);
    // Delete websocket token cookie
    // Disconnect websockets of the user, websocket disconnection will update presence status (user:{id}:presence)
    await app.io.in(`user:${userId}`).disconnectSockets();
    // Successful sign out
    return { statusCode: 200, message: "You have signed out.", data: null };
  } catch (error: any) {
    return { statusCode: 500, message: "Failed to sign out.", data: null };
  }
}

// Current user info handler
export async function getCurrentUserInfo(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;

  try {
    const data: Partial<Types.CachedUserProfile> = await app.redis.hGetAll(`user:${userId}:profile`);
    if (Object.keys(data).length === 0) {
      return { statusCode: 404, message: "User not found.", data: null };
    }
    const profileData: Types.CachedUserProfile = {
      id: data.id ?? "",
      email: data.email ?? "",
      username: data.username ?? "",
      avatarUrl: data.avatarUrl ?? "",
      twoFA: data.twoFA ?? "",
      apiKey: data.apiKey ?? ""
    };

    let profile: Types.UserProfileWithStatus | null = null;
    // Get presence status from Redis
    let statuses: string[] = await app.getStatuses([userId!]);
    const doNotDisturb = await app.redis.hGet(`user:${userId}:presence`, "doNotDisturb");
    if (doNotDisturb === "true") {
      statuses[0] = "stateless";
    }

    profile = {
      id: parseInt(profileData?.id, 10),
      email: profileData?.email,
      username: profileData?.username,
      avatarUrl: profileData?.avatarUrl,
      twoFA: profileData?.twoFA === "true",
      apiKey: (profileData?.apiKey === "" ? undefined : profileData?.apiKey),
      status: (statuses.length > 0) ? statuses[0] : "offline"
    };

    return { statusCode: 200, message: "User data retrieved.", data: profile };
  } catch (error: any) {
    app.log.error(error, "Error retrieving user data");
    return { statusCode: 500, message: "Failed to retrieve user data.", data: null };
  }
}

// Export all user data as CSV or JSON in a ZIP file handler
export async function exportUserData(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse | void> {
  const userId: number = request.userId;
  const { type } = request.query as Types.ExportData;

  try {
    // 1. Get all user data from database
    const data: Types.FullExportData | null = await app.prisma.getFullExportData(userId);

    if (!data || !data.profile) {
      return { statusCode: 404, message: "No data found for export.", data: null };
    }

    const username = data.profile!.username;

    // 2. Config headers before piping
    reply.raw.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${username}-${type}.zip"`,
      "Cache-Control": "no-cache"
    });

    // 3. Create ZIP archive
    const archive: archiver.Archiver = archiver("zip", { zlib: { level: 5 } });

    // 4. Pipe the archive stream to the raw Fastify response
    archive.pipe(reply.raw);

    // 5. Add data to the ZIP
    if (type ===  "csv") {
      // Automatic use for all data keys
      Object.entries(data).forEach(([key, value]) => {
        if (!value) {
          return;
        }

        const filename: string = `${key}.csv`;
        const csvStream: Transform = format.format({ headers: true, delimiter: ";" });
        archive.append(csvStream, { name: filename });
      
        if (Array.isArray(value)) {
            value.forEach(row => csvStream.write(row));
        } else {
          csvStream.write(value);
        }
        csvStream.end();
      });
    } else {
      // Add JSON data as a file
      archive.append(JSON.stringify(data, null, 2), { name: `${username}.json` });
    }

    // 6. Add images to the ZIP
    if (data.profile.avatarUrl && data.profile.avatarUrl !== "default.png") {
      const filePath: string = "/data/uploads/" + data.profile.avatarUrl;
      // Check if file exists
      if (existsSync(filePath)) {
        // Add the image file to the ZIP
        archive.file(filePath, { name: `images/${data.profile.avatarUrl}` });
      }
    }

    // 7. Finalize archive (important: do this after appending all files, otherwise the stream will end immediately and the client will receive an incomplete zip)
    await archive.finalize();

  } catch (error: any) {
    app.log.error(error, "Error during data export");
    // If pipe already start and headers sent, we cannot send an error response, we just end the stream
    if (!reply.raw.headersSent) {
      return { statusCode: 500, message: "Export failed.", data: null };
    }
    reply.raw.end();
  }
}

// Routes for static pictures handler
export async function getImage(request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse | void> {
  const { filename } = request.params as Types.GetImage;

  // Images publiques
  const publicImages = ["default.png", "42logo.png"];
  if (filename && !publicImages.includes(filename)) {
    // Auth middleware for non-public images
    await authMiddleware(request, reply);
    // If auth middleware already sent a response (unauthorized),
    // we stop here
    if (reply.sent) {
      return;
    }
  }

  // Validate filename presence
  if (!filename) {
    return { statusCode: 404, message: "File not found.", data: null };
  }
  const filePath: string = "/data/uploads/" + filename;
  // Check if file exists
  if (!existsSync(filePath)) {
    return { statusCode: 404, message: "File not found.", data: null };
  }
  return reply.sendFile(filename);
}

// Health check handler
export async function healthCheck(): Promise<Types.ControllerResponse> {
  return { statusCode: 200, message: "OK", data: { service: "Transcendence API.", timestamp: new Date().toISOString() } };
}

// Friend request handler
export async function friendRequest(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const senderId: number = request.userId;
  const { id: receiverId } = request.body as Types.FriendRequest;

  if (senderId === undefined) {
    return { statusCode: 401, message: "User not authenticated.", data: null };
  }

  if (receiverId === senderId) {
    return { statusCode: 400, message: "You can't friend yourself.", data: null };
  }

  const receiver: Types.UserWithBlocked | null = await app.prisma.user.findUnique({
    where: { id: receiverId },
    include: { blocked: true }
  });
  if (!receiver || !receiver.validated || receiver.anonymized) {
    return { statusCode: 404, message: "Receiver user not found.", data: null };
  }
  if (receiverId === senderId) {
    return { statusCode: 400, message: "You cannot send a friend request to yourself.", data: null };
  }
  // Check if the sender is blocked by the receiver
  // Do not return an error to avoid giving information and privacy,
  // just return a success message without creating the friend request
  if (receiver.blocked.length > 0) {
    const isBlocked: boolean = receiver.blocked.some((blocked: Blocked) => blocked.blockedId === senderId);
    if (isBlocked) {
      return { statusCode: 201, message: "Friend request has been sent.", data: null };
    }
  }

  // Normalization of the pair for uniqueness
  const { lowerId, higherId }: { lowerId: number; higherId: number } = normalizePair(senderId!, receiverId);
  // Upsert friend request
  try {
    const existingRequest: FriendshipRequest | null = await app.prisma.friendshipRequest.findUnique({
      where: { userId_friendId: { userId: lowerId, friendId: higherId } }
    });
    let friendshipRequest: FriendshipRequest | null = null;
    if (existingRequest) {
      if (existingRequest.status === "pending") {
        const message = (existingRequest.senderId === senderId) ? "You have already sent a friend request to this user." : "Friend request already pending.";
        return { statusCode: 400, message, data: null };
      }
      const areFriends: Friend | null = await app.prisma.friend.findUnique({
        where: { userId_friendId: { userId: lowerId, friendId: higherId } }
      });
      if (areFriends) {
        return { statusCode: 400, message: "You are already friends.", data: null };
      }
      if ((existingRequest.status === "declined" || existingRequest.status === "accepted") && areFriends === null) {
        friendshipRequest = await app.prisma.friendshipRequest.update({
          where: { id: existingRequest.id },
          data: {
            senderId,
            receiverId,
            status: "pending",
            createdAt: new Date() // update timestamp to now
          }
        });
      }
    } else {
      friendshipRequest = await app.prisma.friendshipRequest.create({
        data: {
          senderId,
          receiverId,
          userId: lowerId,
          friendId: higherId,
          status: "pending" // "pending" | "accepted" | "declined"
        }
      });
    }
    if (!friendshipRequest) {
      return { statusCode: 500, message: "Internal server error.", data: null };
    }
    const profileData: Partial<Types.CachedUserProfile> = await app.redis.hGetAll(`user:${senderId}:profile`);
    const sender: Types.CachedUserProfile = {
      id: profileData.id ?? "",
      email: profileData.email ?? "",
      username: profileData.username ?? "",
      avatarUrl: profileData.avatarUrl ?? "",
      twoFA: profileData.twoFA ?? "",
      apiKey: profileData.apiKey ?? ""
    };

    // Notify the receiver about the new friend request, with the friendshipRequest id and sender username, avatar url
    await app.io.in(`user:${receiverId}`).emit("friendship_requested", { friendshipRequestId: friendshipRequest.id, senderId: senderId, senderUsername: sender?.username });

    // Successful creation
    return { statusCode: 201, message: "Friend request has been sent.", data: null };
  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Friend request response handler (accept or decline)
export async function friendRequestResponse(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: requestId, status } = request.body as Types.FriendRequestUpdate;
  let otherParticipantId: number | undefined = undefined;

  try {
    let friendshipRequest: FriendshipRequest | null = await app.prisma.friendshipRequest.findUnique({
      where: { id: requestId },
      include: {
        sender: { select: { id: true, username: true, avatarUrl: true } },
        receiver: { select: { id: true, username: true, avatarUrl: true } }
      }
    });
    if (!friendshipRequest) {
      return { statusCode: 404, message: "Friend request not found.", data: null };
    }

    if (friendshipRequest.receiverId !== userId || friendshipRequest.status !== "pending") {
      return { statusCode: 403, message: "Not allowed.", data: null };
    }

    if (!status) {
      await app.prisma.friendshipRequest.update({
        where: { id: requestId },
        data: { status: "declined" }
      });
      // Notify the sender about the decline
      // await app.io.in(`user:${friendshipRequest.senderId}`).emit("friendship_declined", { friendshipRequestId: friendshipRequest.id, senderId: friendshipRequest.senderId });
      return { statusCode: 200, message: "Friend request declined.", data: null };
    }

    // --- ATOMIC TRANSACTION ---
    let result: { room: Room | null; friendship: Friend | null } = await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<{ room: Room | null; friendship: Friend | null }> => {
      // Normalization of the pair for uniqueness
      const { lowerId, higherId }: { lowerId: number; higherId: number } = normalizePair(friendshipRequest!.userId, friendshipRequest!.friendId);
      // 1. Create a private room for the friendship
      const room = await transaction.room.create({
        data: {
          isPrivate: true,
          topic: `${uuidv7()}`, // we use a random topic to avoid any issue with websocket presence and messages, we will update it later with the usernames for better readability
          creatorId: friendshipRequest!.senderId, // we can set the sender as the creator of the room, it does not have a real impact on the functionality
          participants: {
            create: [
              { userId: lowerId, lastActivityId: `${Number(new Date())}-0` },
              { userId: higherId, lastActivityId: `${Number(new Date())}-0` }
            ]
          }
        }
      });
      // 2. Create the friendship link
      const friendship: Friend | null = await transaction.friend.create({
        data: { userId: lowerId, friendId: higherId, roomId: room.id }
      });
      // 3. Update the friend request
      await transaction.friendshipRequest.update({
        where: { id: requestId },
        data: { status: "accepted" }
      });
      return { room, friendship };
    });

    if (!result.friendship || !result.room) {
      return { statusCode: 500, message: "Internal server error.", data: null };
    }
    // join the room via websocket to update presence and allow real-time messaging
    await app.io.in(`user:${friendshipRequest.receiverId}`).socketsJoin(`room:${result.room.id}`);
    await app.io.in(`user:${friendshipRequest.senderId}`).socketsJoin(`room:${result.room.id}`);

    // --- NOTIFICATIONS VIA WEBSOCKET ---
    otherParticipantId = friendshipRequest.senderId === userId ? friendshipRequest.receiverId : friendshipRequest.senderId;

      const user: Record<string, string> = await app.redis.hGetAll(`user:${userId}:profile`);
      const statuses: string[] = await app.getStatuses([userId!]);
      const friend = {
        id: user.id,
        username: user.username,
        email: user.email,
        avatarUrl: user.avatarUrl,
        isBlocked: false, // we can get the real blocked status from blocked service if needed
        status: (statuses.length > 0) ? statuses[0] : "offline", // we can get the real status from presence service if needed
        roomId: result.room.id,
        unreadCount: 0 // we can get the real unread count from messages service if needed
      };

    // Notify the sender about the acceptance
    await app.io.in(`user:${otherParticipantId}`).emit("friendship_accepted", { friend });

    return reply.created("Friend request accepted.", {
      friendId: otherParticipantId, 
      roomId: result.room.id
    });
  } catch (error: any) {
    // app.log.error(error, "Error accepting friend request");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Remove friendship handler
export async function unfriend(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: friendId } = request.body as Types.Unfriend;

  // Validate friendId
  if (isNaN(friendId) || friendId === userId) {
    return { statusCode: 400, message: "Invalid userId.", data: null };
  }
  // Normalization of the pair for uniqueness
  const { lowerId, higherId }: { lowerId: number; higherId: number } = normalizePair(userId!, friendId);
  // Delete friendship
  try {
    const friend: Friend | null = await app.prisma.friend.findUnique({
      where: { userId_friendId: { userId: lowerId, friendId: higherId } }
    });
    if (!friend) {
      return { statusCode: 404, message: "Friendship not found.", data: null };
    }
    // remove participant from private room
    const roomId: number | null = friend.roomId;
    if (roomId) {
      await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<void> => {
        //mark participant as left
        await transaction.participant.update({
          where: { userId_roomId: { userId, roomId } },
          data: { leftAt: new Date() }
        });

        await transaction.participant.update({
          where: { userId_roomId: { userId: friendId, roomId } },
          data: { leftAt: new Date() }
        });

        await transaction.room.update({
          where: { id: roomId },
          data: { isEmpty: true } // we change the topic to prevent any access to the room with the old topic, and we set isEmpty to true to mark it as deleted for the frontend, we will actually delete it later with a scheduled job to avoid issues with websocket presence and messages
        });

        // delete friendship record
        await transaction.friend.delete({
          where: { userId_friendId: { userId: lowerId, friendId: higherId } }
        });
      });
    } else {
      return { statusCode: 500, message: "Internal server error.", data: null };
    }
    // leave the room via websocket to update presence and prevent real-time messaging
    await app.io.in(`user:${userId}`).socketsLeave(`room:${roomId}`);
    await app.io.in(`user:${friendId}`).socketsLeave(`room:${roomId}`);

    // Notify the unfriended user via websocket
    await app.io.in(`user:${friendId}`).emit("remove_user", { userId });
    // Successful removal of friend do not forget to update friend list in frontend
    // and notify the user (Redis pub/sub) which sent the request
    return { statusCode: 200, message: "Friend has been removed.", data: { userId: friendId, roomId } };
  } catch (error: any) {
    // app.log.error(error, "Error removing friend");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Blocked users list handler
export async function blockedUsers(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;

  // Get blocked users from database
  try {
    const blocked: Blocked[] = await app.prisma.blocked.findMany({
      where: { userId: userId }
    });
    return { statusCode: 200, message: "Blocked users list has been retrieved.", data: { blocked } };
  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Block user handler
export async function blockUser(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: blockedId } = request.body as Types.BlockUser;

  // Prevent blocking oneself
  if (blockedId === userId) {
    return { statusCode: 400, message: "You cannot block yourself.", data: null };
  }

  // Create blocked record
  try {
    const existingBlock: Blocked | null = await app.prisma.blocked.findUnique({
      where: { userId_blockedId: { userId: userId, blockedId } }
    });
    if (existingBlock) {
      return { statusCode: 400, message: "User is already blocked.", data: null };
    }

    const blocked: Blocked = await app.prisma.blocked.create({
      data: { userId: userId, blockedId }
    });
    if (!blocked) {
      return { statusCode: 500, message: "Internal server error.", data: null };
    }
  
    // We do not send an event for blocking to reduce noise

    // Successful block of user do not forget to update blocked list in frontend
    return { statusCode: 201, message: "User has been blocked.", data: { blockedId: blockedId } };
  } catch (error: any) {
    // app.log.error(error, "Error blocking user");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Unblock user handler
export async function unblockUser(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: blockedId } = request.body as Types.UnblockUser;

  // Prevent unblocking oneself
  if (blockedId === userId) {
    return { statusCode: 400, message: "You cannot unblock yourself.", data: null };
  }
  // Delete blocked record
  try {
    const response: Types.ControllerResponse = await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<Types.ControllerResponse> => {
      const blockedRecord: Blocked | null = await transaction.blocked.findUnique({
        where: { userId_blockedId: { userId: userId, blockedId } }
      });
      if (!blockedRecord) {
        return { statusCode: 404, message: "Blocked record not found.", data: null };
      }
      await transaction.blocked.delete({
        where: { userId_blockedId: { userId: userId, blockedId } }
      });
      // Successful unblock of user do not forget to update blocked list in frontend
      return { statusCode: 200, message: "User has been unblocked.", data: { unblockedId: blockedId } };
    });

    return response;
    // We do not send an event for unblocking to reduce noise
  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// User profile by ID handler
export async function getProfile(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: profileId } = request.query as Types.GetProfile;

  try {
    const { lowerId, higherId }: { lowerId: number; higherId: number } = normalizePair(userId!, profileId);

    const profile = await app.prisma.user.findUnique({
      where: { id: profileId },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        // Check if i blocked him
        blockedBy: {
          where: { userId: userId! }
        },
        anonymized: false,  // only for safety, should not be returned by the database if the user is anonymized
        // Check if we are friends
        // Note: normalizePair return an object {userId, friendId}
        friends: {
          where: {
            userId: lowerId,
            friendId: higherId
          }
        }
      }
    });

    if (!profile) {
      return { statusCode: 404, message: "User not found.", data: null };
    }

    // Les résultats des relations sont des tableaux (car c'est du 1-n dans le schéma)
    const isBlocked: boolean = profile.blockedBy.length > 0;
    const isFriend: boolean = profile.friends.length > 0;

    return { statusCode: 200, message: "User profile has been retrieved.", data: { userId: profile.id, username: profile.username, avatarUrl: profile.avatarUrl, isBlocked: isBlocked, isFriend: isFriend } };

    // return reply.ok("User profile has been retrieved.", { userId: user.id, username: user.username, avatarUrl: user.avatarUrl, isBlocked: Boolean(blocked), isFriend: Boolean(friend) });
  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Create room handler
export async function createRoom(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { topic } = request.body as Types.CreateRoom;

  try {
    // --- ATOMIC TRANSACTION ---
    const result: Types.ControllerResponse = await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<Types.ControllerResponse> => {
      // count rooms with the same topic
      const existingRoomsCount: number = await transaction.room.count({
        where: { topic }
      })
      if (existingRoomsCount > 0) {
        return { statusCode: 400, message: "A room with this topic already exists.", data: null };
      }
      // count rooms created by the user
      const userRoomsCount: number = await transaction.room.count({
        where: { creatorId: userId, isEmpty: false }
      });
      // For testing 30 restore to 3 after
      if (userRoomsCount >= 30) {
        return { statusCode: 400, message: "You have reached the maximum number [3] of rooms you can create.", data: null };
      }
      // 1. Create room with participant in one step
      const room: Room = await transaction.room.create({
        data: {
          topic,
          creatorId: userId,
          isPrivate: false,
          participants: { create: { userId, lastActivityId: `${Number(new Date())}-0` } }
        }
      });

      // Signal to WebSocket local or distant to subscribe
      await app.io.in(`user:${userId}`).socketsJoin(`room:${room!.id}`);
  
      // Successful creation
      return { statusCode: 201, message: "Room has been created.", data: { id: room!.id, topic: room!.topic, createdAt: room!.createdAt, unreadCount: 0, connectedCount: 1 } };
    });
    
    return result;

  } catch (error: any) {
    app.log.error(error, "Error creating room");
    return { statusCode: 500, message: "Failed to create room.", data: null };
  }
}

// Join a specific room handler
export async function joinRoom(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: roomId } = request.body as Types.JoinRoom;

  try {
    const room: Room | null = await app.prisma.room.findUnique({
      where: { id: roomId, isPrivate: false }
    });
    if (!room)
      return { statusCode: 404, message: "Room not found.", data: null };

    if (room.isEmpty)
      return { statusCode: 404, message: "This room no longer exists.", data: null };

    // Upsert participant record (to reset leftAt if re-joining)
    await app.prisma.participant.upsert({
      where: { userId_roomId: { userId, roomId } },
      update: { leftAt: null }, // reset leftAt to null if re-joining
      create: { userId, roomId }
    });

  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
  try {
    // Join room in websocket
    await app.io.in(`user:${userId}`).socketsJoin(`room:${roomId}`);

    setTimeout(async () => {
      const userConnected: number = await getConnectedUsers(app, `room:${roomId}`);
      await app.io.to(`room:${roomId}`).emit("update_room_member_count", { roomId: roomId, connectedCount: userConnected });
    }, 100);
    // Maybe not necessary to notify all, the frontend can update its state after joining
  } catch (error: any) {
    return { statusCode: 500, message: "Failed to notify user.", data: null };
  }
  
  // return participant and 50 last messages?
  return { statusCode: 200, message: "You have joined the room.", data: { roomId } };
}

// Leave a specific room handler
export async function leaveRoom(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: roomId } = request.body as Types.LeaveRoom;

  try {
    const room: Room | null = await app.prisma.room.findUnique({
      where: { id: roomId, isEmpty: false }
    });
    if (!room) {
      return { statusCode: 404, message: "Room not found.", data: null };
    }
    // Prevent leaving if global room
    if (room.id === 1)
      return { statusCode: 403, message: "You cannot leave the global room.", data: null };
    // Prevent leaving if private room
    if (room.isPrivate)
      return { statusCode: 403, message: "You can only leave public rooms.", data: null };

    const participant: Participant | null = await app.prisma.participant.findUnique({
      where: { userId_roomId: { userId, roomId }, leftAt: null }
    });
    if (!participant) {
      return { statusCode: 403, message: "You are not a participant of this room.", data: null };
    }

    // Transaction: mark participant as left and delete room if empty
    await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<void> => {
      await transaction.participant.update({
        where: { userId_roomId: { userId, roomId } },
        data: { leftAt: new Date() }
      });
      const count: number = await transaction.participant.count({
        where: { roomId, leftAt: null }
      });
      
      if (count === 0) {
        // Delete room if no participants left
        // await transaction.room.delete({ where: { id: roomId } });
        // Instead of deleting the room, we mark it as empty to keep the chat history and avoid issues with foreign keys (e.g., messages)
        await transaction.room.update({ where: { id: roomId }, data: { isEmpty: true, topic: `${room!.topic}-${uuidv7()}` } });
        await app.io.except(`user:${userId}`).emit("remove_room", { roomId });
      }
    });
    // Leave room in websocket
    await app.io.in(`user:${userId}`).socketsLeave(`room:${roomId}`);

    setTimeout(async () => {
      // Check if the room is empty after a delay to ensure all transactions are completed and to handle
      const userConnected: number = await getConnectedUsers(app, `room:${roomId}`);
      await app.io.to(`room:${roomId}`).emit("update_room_member_count", { roomId: roomId, connectedCount: userConnected });
    }, 100);

  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
  // Successful leave
  return { statusCode: 200, message: "You have left the room.", data: { roomId } };
}

// Friendships list with cursor-based pagination handler
export async function friendshipsList(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { cursor } = request.query as Types.PaginateFriendships;

  try {
    const { friendshipRequests, nextCursor, hasMore } = await paginateFriendshipRequests(app, userId!, cursor);

    return { statusCode: 200, message: "Friendship requests list has been retrieved.", data: { friendshipRequests, nextCursor, hasMore } };
  } catch (error: any) {
    return { statusCode: 500, message: "Failed to retrieve friendship requests list.", data: null };
  }
}

// Friends in a specific room with cursor-based pagination handler
export async function friendsInRoom(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { cursor } = request.query as Types.PaginateFriends;

  try {
    // Get friends in the room with pagination
    const { friends, nextCursor, hasMore } = await paginateFriends(app, userId!, cursor);

    return { statusCode: 200, message: "Friends in room have been retrieved.", data: { friends, nextCursor, hasMore } };
  } catch (error: any) {
    // app.log.error(error, "Error retrieving friends in room");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Messages in specific room route with pagination (using app.redisStream for initial load)
export async function messagesInRoom(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: roomId, cursor } = request.query as Types.PaginateMessages;

  try {
    // 1. SECURITY: Verify that the user is a participant
    const isParticipant: Participant | null = await app.prisma.participant.findUnique({
      where: { userId_roomId: { userId: userId, roomId: roomId } }
    });
    if (!isParticipant) {
      return { statusCode: 403, message: "You are not a participant of this room.", data: null };
    }
    // Get messages in the room with pagination
    const { messages, nextCursor, hasMore } = await paginateRoomMessages(app, userId!, roomId, cursor);

    return { statusCode: 200, message: "Messages have been retrieved.", data: { messages, nextCursor, hasMore } };
  } catch (error: any) {
    // app.log.error(error, "Error retrieving messages");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Joined rooms with cursor-based pagination handler
export async function joinedRooms(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { cursor } = request.query as Types.PaginateJoined;

  try {
    // Get public rooms where the user is a participant and has not left
    const { rooms, nextCursor, hasMore } = await paginateJoinedRooms(app, userId!, cursor);

    // return { items: sliced, nextCursor, hasMore };
    return { statusCode: 200, message: "Joined rooms have been retrieved.", data: { rooms, nextCursor, hasMore } };
  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Search rooms by topic with keyword parameter and type (joined or others) handler
export async function searchRooms(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { keyword, filter, cursor } = request.query as Types.SearchRooms;

  if (keyword.length < 5) {
    return { statusCode: 400, message: "Keyword must be at least 5 characters long.", data: null };
  }
  try {
    // Search for rooms with topics containing the keyword string (case-insensitive) in joined or others rooms based on filter
    const { rooms, nextCursor, hasMore } = await paginateSearchRooms(app, userId!, keyword, filter, cursor);
    
    return { statusCode: 200, message: `Results have been retrieved from ${filter} rooms.`, data: { rooms, nextCursor, hasMore } };
  } catch (error: any) {
    app.log.error(error, "Error searching rooms by topic");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Search users by username handler
export async function searchUsers(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { keyword, filter, cursor } = request.query as Types.SearchUsers;

  if (keyword.length < 5) {
    return { statusCode: 400, message: "Keyword must be at least 5 characters long.", data: null };
  }
  try {
    // Search for users with usernames containing the keyword string (case-insensitive)
    const { users, nextCursor, hasMore } = await paginateSearchUsers(app, userId!, keyword, filter, cursor);

    return { statusCode: 200, message: `Results have been retrieved from ${filter == "friends" ? "friends" : "others users"}.`, data: { users, nextCursor, hasMore } };
  } catch (error: any) {
    app.log.error(error, "Error searching users");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Search messages in a room by content with keyword parameter handler
export async function searchMessages(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: roomId, keyword, cursor } = request.query as Types.SearchMessages;

  if (keyword.length < 5) {
    return { statusCode: 400, message: "Keyword must be at least 5 characters long.", data: null };
  }
  try {
    // 1. SECURITY: Verify that the user is a participant
    const isParticipant: Participant | null = await app.prisma.participant.findUnique({
      where: { userId_roomId: { userId: userId, roomId: roomId } }
    });
    if (!isParticipant) {
      return { statusCode: 403, message: "You are not a participant of this room.", data: null };
    }

    // Search for messages in the room with content containing the query string (case-insensitive) with pagination
    const { messages, nextCursor, hasMore } = await paginateSearchMessages(app, roomId, keyword, cursor);

    return { statusCode: 200, message: "Search message results have been retrieved.", data: { messages, nextCursor, hasMore } };
  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Current user profile handler
export async function apiMe(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;

  try {
    const profile: User | null = await app.prisma.user.findUnique({
      where: { id: userId }
    });
    const data: Types.ApiUserProfile = {
      id: profile!.id,
      createdAt: profile!.createdAt,
      username: profile!.username,
      email: profile!.email,
      avatarUrl: profile!.avatarUrl,
      twoFA: profile!.twoFA,
      validated: profile!.validated,
      apiKey: profile!.apiKey
    };
    return { statusCode: 200, message: undefined, data: data };

  } catch (error: any) {
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Get all joined rooms handler
export async function apiRoomsJoined(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;

  try {
    // Get participant records with room info
    const items: Types.ParticipantWithRoom[] = await app.prisma.participant.findMany({
      where: {
        userId,
        leftAt: null,
        room: {
          isPrivate: false,
          isEmpty: false, // Exclude empty rooms (should not happen for private rooms but just in case)
        }
      },
      orderBy: [
        { roomId: "desc" }
      ],
      select: {
        unreadCount: true,
        room: true
      },
      distinct: ["roomId"] // Ensure distinct rooms in case of multiple participant records (e.g., rejoining)
    }); // Add as any if want to set ttl to prevent Typescript error

    // Map rooms to desired format and filter
    const filteredRooms: Types.FilteredRoom[] = (await Promise.all(items.map(async (item: Types.ParticipantWithRoom) => {
      if (!item.room) {
        return null;
      }

      return {
        id: item.room.id,
        topic: item.room.topic,
        createdAt: item.room.createdAt,
        unreadCount: item.unreadCount,
        connectedCount: await getConnectedUsers(app, `room:${item.room.id}`) // Get real-time connected users count from Redis
      };
    }))).filter((room: Types.FilteredRoom | null): room is Types.FilteredRoom => room !== null);
      
    return { statusCode: 200, message: undefined, data: filteredRooms };
  } catch (error: any) {
    app.log.error(error, "Error fetching joined rooms");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Block user handler
export async function apiBlock(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { username } = request.params as Types.BlockUserParams;

  // Create blocked record
  try {
      const user: User = await app.prisma.user.findUnique({
      where: { username },
      select: { id: true }
    });
    if (!user) {
      return { statusCode: 404, message: "User not found.", data: null };
    }
    const blockedId: number = user.id;
    // Prevent blocking oneself
    if (blockedId === userId) {
      return { statusCode: 400, message: "You cannot block yourself.", data: null };
    }

    // check if already blocked
    const existingBlock: Blocked | null = await app.prisma.blocked.findUnique({
      where: { userId_blockedId: { userId: userId, blockedId } }
    });
    if (existingBlock) {
      return { statusCode: 400, message: "User is already blocked.", data: null };
    }

    await app.prisma.blocked.create({
      data: { userId: userId, blockedId },
      include: { blocked: { select: { username: true } } }
    });

    // We do not send an event for blocking to reduce noise
    // Successful block of user do not forget to update blocked list in frontend
    return { statusCode: 201, message: undefined, data: { message: `You blocked ${username}.` } };
  } catch (error: any) {
    app.log.error(error, "Error blocking user");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Unblock user handler
export async function apiUnblock(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { username } = request.params as Types.UnblockUserParams;

  // Delete blocked record
  try {
    const user: User = await app.prisma.user.findUnique({
      where: { username },
      select: { id: true }
    });
    if (!user) {
      return { statusCode: 404, message: "User not found.", data: null };
    }
    const blockedId: number = user.id;
    // Prevent unblocking oneself
    if (blockedId === userId) {
      return { statusCode: 400, message: "You cannot unblock yourself.", data: null };
    }

    const result: Types.ControllerResponse = await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<Types.ControllerResponse> => {
      const blockedRecord: Blocked | null = await transaction.blocked.findUnique({
        where: { userId_blockedId: { userId: userId, blockedId } }
      });
      if (!blockedRecord) {
        return { statusCode: 404, message: "User is not blocked.", data: null };
      }
      await transaction.blocked.delete({
        where: { userId_blockedId: { userId: userId, blockedId } }
      });
      // Successful unblock of user do not forget to update blocked list in frontend
      return { statusCode: 201, message: undefined, data: { message: `You removed ${username} from your blocked list.` } };
    });
    return result;

    // We do not send an event for unblocking to reduce noise
  } catch (error: any) {
    app.log.error(error, "Error unblocking user");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Export data handler (CSV or JSON) with API key authentication
export async function apiExportData(app: FastifyInstance, request: FastifyRequest, reply: FastifyReply): Promise<Types.ControllerResponse | void> {
  const userId: number = request.userId;
  // Use cast because schema guanrantee that type is either "csv" or "json"
  const { type } = request.params as Types.ExportData;

  try {
    // 1. Get all user data from database
    const data: Types.FullExportData | null = await app.prisma.getFullExportData(userId);
    
    if (!data || !data.profile) {
      return { statusCode: 404, message: "No data found for export.", data: null };
    }

    const username: string = data.profile.username;

    // 2. Set headers BEFORE piping the archive to ensure they are sent correctly and not overridden by the streaming process. This is crucial for the client to recognize the response as a file download.
    reply.raw.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${username}-${type}.zip"`,
      "Cache-Control": "no-cache"
    });

    // 3. Create ZIP archive
    const archive: archiver.Archiver  = archiver("zip", { zlib: { level: 5 } });

    // 4. Pipe the archive stream to the raw Fastify response
    archive.pipe(reply.raw);

    // 5. Add data to the ZIP
    if (type === "csv") {
      // Automatic use for all data keys
      Object.entries(data).forEach(([key, value]) => {
        if (!value) {
          return;
        }
        
        const csvStream = format.format({ headers: true, delimiter: ";" });
        archive.append(csvStream, { name: `${key}.csv` });
        
        if (Array.isArray(value)) {
          value.forEach(row => csvStream.write(row));
        } else {
          csvStream.write(value);
        }
        csvStream.end();
      });
    } else {
      // Add JSON data as a file
      archive.append(JSON.stringify(data, null, 2), { name: `${username}.json` });
    }

    // 6. Add images to the ZIP
    if (data.profile.avatarUrl && data.profile.avatarUrl !== "default.png") {
      const filePath = "/data/uploads/" + data.profile.avatarUrl;
      if (existsSync(filePath)) {
        // Add the image file to the ZIP
        archive.file(filePath, { name: `images/${data.profile.avatarUrl}` });
      }
    }

    // 7. Finalize archive (important: do this after appending all files, otherwise the stream will end immediately and the client will receive an incomplete zip)
    await archive.finalize();

  } catch (error) {
    app.log.error(error, "Error during export");
    // If pipe already start and headers sent, we cannot send an error response, we just end the stream
    if (!reply.raw.headersSent) {
      return { statusCode: 500, message: "Export failed.", data: null };
    }
    reply.raw.end();
  }
}

// Two-factor authentication update handler
export async function apiUpdateTwoFA(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { twoFA } = request.body as Types.UpdateTwoFA;

  try {
    const user: User = await app.prisma.user.update({
      where: { id: userId },
      data: { twoFA }
    });
    if (!user) {
      return { statusCode: 404, message: "User not found.", data: null };
    }
    await app.redis.hSet(`user:${userId}:profile`, "twoFA", twoFA ? "true" : "false");
    await app.io.in(`user:${userId}`).emit("update_current_user", { twoFA: user.twoFA });
    return { statusCode: 200, message: undefined, data: { message: `Two-factor authentication ${twoFA ? "enabled" : "disabled"}.` } };
  } catch (error: any) {
    app.log.error(error, "Error updating two-factor authentication");
    if (error.code && error.name && error.name.startsWith("PrismaClient")) {
      return { statusCode: 400, message: "A database error occurred. Please try again later.", data: null };
    }
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}

// Route to update room topic using API key authentication with additional security checks to prevent abuse
export async function apiUpdateRoomTopic(app: FastifyInstance, request: FastifyRequest): Promise<Types.ControllerResponse> {
  const userId: number = request.userId;
  const { id: roomId } = request.params as Types.UpdateRoomParams;
  const { topic } = request.body as Types.UpdateRoomBody;

  try {
    // Check if current user is the creator of the room or has a specific role that allows updating the room topic (this example assumes only the creator can update the topic, but you can extend it with roles/permissions as needed)
    // and the only one in the room to prevent topic update abuse (e.g., trolling) and ensure that the topic is relevant to the current discussion
    const room: Types.RoomWithParticipantUserId | null = await app.prisma.room.findUnique({
      where: { id: roomId },
      include: {
        participants: {
          where: { leftAt: null },
          select: { userId: true }
        }
      }
    });
    if (!room) {
      return { statusCode: 404, message: "Room not found.", data: null };
    }
    if (room.creatorId !== userId) {
      return { statusCode: 403, message: "Only the creator of the room can update the topic.", data: null };
    }

    // Check if the user is the only participant in the room
    if (room.participants.length !== 1) {
      return { statusCode: 403, message: "You can update only if you are the only participant in the room.", data: null };
    }

    // 2. Update the room topic
    await app.prisma.room.update({
      where: { id: roomId },
      data: { topic }
    });

    return { statusCode: 200, message: undefined, data: { message: "You updated the room." } };
  } catch (error: any) {
    app.log.error(error, "Error updating room topic");
    return { statusCode: 500, message: "Internal server error.", data: null };
  }
}
