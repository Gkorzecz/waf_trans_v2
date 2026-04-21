// ./services/socketio.ts

import { FastifyInstance } from "fastify";
import { Participant, Friend, Blocked } from "@prisma/client"; // ORM Prisma
import { Socket } from "socket.io";
import cookie from "cookie";
import jwt from "jsonwebtoken";
import * as Types from "../types/types.js"; // TypeScript types
import { getConnectedUsers } from "./get-connected-users.js";


// Get all rooms of the user (and join them if a socket is provided), also emit updated member count for each room
async function updateUserRoomsAndCounts(app: FastifyInstance, socket: Socket | null, userId: number): Promise<void> {
  const participants: Types.ParticipantWithPublicRoom[] = await app.prisma.participant.findMany({
    where: { userId, leftAt: null },
    select: { roomId: true, room: { select: { isPrivate: true } } }
  });
  for (const p of participants) {
    const roomName: string = `room:${p.roomId}`;
    if (socket) {
      await socket.join(roomName);
    }
  }
  setTimeout(async () => {
    for (const p of participants) {
      const roomName: string = `room:${p.roomId}`;
      if (!p.room.isPrivate) {
        const connectedCount: number = await getConnectedUsers(app, roomName);
        await app.io.to(roomName).emit("update_room_member_count", { roomId: p.roomId, connectedCount });
      }
    }
  }, 500); // wait 500ms to ensure the socket is fully connected before emitting counts
}

// notify friends when user connects/disconnects
async function notifyPresence(app: FastifyInstance, id: number, status: string, begin: boolean = false): Promise<void> {
  await app.prisma.friend.findMany({
    where: {
      OR: [
        { userId: id },
        { friendId: id }
      ]
    }
  }).then(async (friends: Friend[]) => {
    const friendIds: number[] = friends.map((f: Friend) => (f.userId === id ? f.friendId : f.userId));
    const doNotDisturb: string | null = await app.redis.hGet(`user:${id}:presence`, "doNotDisturb");
    friendIds.forEach(async (fid: number) => {
      const roomName: string = `user:${fid}`;
      // Vérification : sockets présents dans la room ?
      const socketsInRoom: Set<string> = await app.io.in(roomName).allSockets();
      if (socketsInRoom.size > 0) {
        await app.io.to(roomName).emit("presence", { id, status: (doNotDisturb === "true") ? "offline" : status });
      } else {
        app.log.warn(`NO SOCKET in room ${roomName} for presence update of user ${id} (${status})`);
      }
      // Also self emit current friend status to update friends list if the user is online,
      // so they have the correct status in their friends list without waiting for the next presence change 
      if (begin) {
        const doNotDisturbHim: string | null = await app.redis.hGet(`${roomName}:presence`, "doNotDisturb");
        const friendStatus: string = await app.redis.hGet(`${roomName}:presence`, "status") || "offline";
        await app.io.to(`user:${id}`).emit("presence", { id: fid, status: ( doNotDisturbHim === "true") ? "offline" : friendStatus });
      }
    });
    await app.io.to(`user:${id}`).emit("presence", { id, status: (doNotDisturb === "true") ? "stateless" : status });
  }).catch((error: any) => {
    app.log.error(error, "Failed to notify friends about presence change");
  });
}

async function cleanRedisKeys(app: FastifyInstance, pattern: string): Promise<void> {
  try {
    const keys: string[] = await app.redis.keys(pattern);
    if (keys.length > 0) {
      await app.redis.del(keys);
      // app.log.info(`Cleaned up stale Redis keys (${pattern}) on server restart`);
    }
  } catch (error: any) {
    app.log.error(error, `Failed to clean up Redis keys (${pattern}) on server restart`);
  }
}

export function setupSocketIOAuthentication(app : FastifyInstance): void {
  // Cleanup redis keys on server restart to prevent stale data
  cleanRedisKeys(app, "user:*:sockets");
  cleanRedisKeys(app, "user:*:presence");

  // Middleware to authenticate and identify users
  app.io.use((socket: Socket, next: (err?: Error) => void) => {
    try {
      const header: string | undefined = socket.handshake.headers.cookie;
      if (!header)
        return next(new Error("No cookie"));
  
      const parsed: Record<string, string | undefined> = cookie.parse(header);
      const token: string | undefined = parsed.session;
      if (!token) {
        return next(new Error("No session"));
      }

      const payload: Types.JWTPayload = jwt.verify(token, process.env.JWT_SECRET!);

      if (typeof payload !== "object" || payload === null || !('userId' in payload)) {
        return next(new Error("Cookie is invalid or corrupted."));
      }
      socket.data.userId = Number((payload as { userId: number }).userId);
  
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  app.io.on("connection", async (socket: Socket) => {
    const userId: number = socket.data.userId;
    const socketId: string = socket.id;

    const userRoom: string = `user:${userId}`;
    const redisKey: string = `${userRoom}:sockets`;
    // const roomConnections = new Map<string, number>(); // Map<roomName, count>

    // ----------------------------
    // USER CONNECTION MANAGEMENT
    // ----------------------------
    // Join the user room
    await socket.join(userRoom);
  
    
    // Add the socket to Redis
    try {
      await app.redis.sAdd(redisKey, socketId); // add socket id to set
      const tabs: number = await app.redis.sCard(redisKey); // get number of tabs
      if (tabs > 1) {
        app.log.info(`Users ${userId} has multiple active connections.`);
      }
    } catch (error: any) {
      app.log.error(error, "Failed to add socket to Redis");
    }
    
    // Get all rooms of the user and join them
    try {
      await updateUserRoomsAndCounts(app, socket, userId);
    } catch (error: any) {
      app.log.error(error, "Failed to join user rooms on connection");
    }

    // Get doNotDisturb to determine the correct status to emit to friends and self on connection
    const hasDoNotDisturb = await app.redis.hExists(`${userRoom}:presence`, "doNotDisturb"); // true/false selon le client
    if (!hasDoNotDisturb) {
      await app.redis.hSet(`${userRoom}:presence`, { doNotDisturb: "false" });
    }

    // Set user as online in Redis with last active time for presence management
    await app.redis.hSet(`${userRoom}:presence`, {
      prevStatus: "offline",
      status: "online",
      last_active: Date.now().toString(),
      last_typing: "0"
    });
    await notifyPresence(app, userId, "online", true);


    // ----------------------------
    // PRESENCE VIA PONG HEARTBEAT
    // ----------------------------
    socket.conn.on("packetCreate", (packet: Types.Packet) => {
      const start: number = Date.now();

      if (packet.type === "ping") {
        app.log.info(`Ping sent to user ${userId} at ${new Date(start).toLocaleTimeString('en-US', { hour12: false })}`);
      }
    });
    socket.conn.on("packet", async (packet: Types.Packet) => {
      if (packet.type === "pong") {
        const now: number = Date.now();

        try {
          const lastActiveStr: string | null = await app.redis.hGet(`${userRoom}:presence`, "last_active");
          const lastActive: number = Number(lastActiveStr) || 0;

          const prevStatus: string | null = await app.redis.hGet(`${userRoom}:presence`, "status");
          const status: string = (now - lastActive > 19 * 1000) ? "away" : "online";

          if (status !== "online") {
            await app.redis.hSet(`${userRoom}:presence`, {
              prevStatus: prevStatus ?? "online",
              status,
              last_active: now.toString()
            });
            if (prevStatus !== status) {
              await notifyPresence(app, userId, status);
            }
          }
          else {
            await app.redis.hSet(`${userRoom}:presence`, {
              last_active: now.toString()
            });
          }
        } catch (error) {
          app.log.error(error, "Error processing timeout");
        }
      }
    });


    // ----------------------------
    // MARK AS READ
    // ----------------------------
    socket.on("mark_as_read", async (data: { roomId: number }) => {
      try {
        // Validate roomId
        if (!data.roomId || isNaN(data.roomId)) {
          return;
        }
        // Check that the user is a participant of the room
        const participant: Participant | null = await app.prisma.participant.findFirst({
          where: {
            roomId: data.roomId,
            userId: userId
          }
        });
        if (!participant)
          return;

        await app.redisStream.updateLastActivity({
          userId: userId,
          roomId: data.roomId,
          lastActivityId: `${Number(Date.now())}-0` // use timestamp as lastActivityId for simplicity, since we only compare it to know if there are new messages or not, and we update it on every mark_as_read, it will work fine for our use case
        });
        // Emit confirmation to user
        await app.io.to(userRoom).emit("last_read_updated", {
          roomId: data.roomId
        });

      } catch (error: any) {
        app.log.error(error, "Error in mark_as_read event");
        await app.io.to(userRoom).emit("notification", {
          type: "error",
          message: "Mark as read failed"
        });
      }
    });


    socket.on("mouse_move", async () => {
      try {
        const now: number = Date.now();
        const lastActiveStr: string | null = await app.redis.hGet(`${userRoom}:presence`, "last_active");
        const status: string = await app.redis.hGet(`${userRoom}:presence`, "status") || "offline";
        const lastActive: number = Number(lastActiveStr) || 0;
        // Prevent spamming mousemove events by checking last active time
        if (now - lastActive < 9 * 1000 && status === "online")
          return;

        // Update last active time on any user activity
        if (status !== "online") {
          await app.redis.hSet(`${userRoom}:presence`, {
            prevStatus: status,
            status: "online",
            last_active: now.toString()
          });
          await notifyPresence(app, userId, "online");
        }
        else {
          await app.redis.hSet(`${userRoom}:presence`, {
            last_active: now.toString()
          });
        }
      } catch (error: any) {
        app.log.error(error, "Error in mouse-move event");
      }
    });

    // ----------------------------
    // DO NOT DISTURB TOGGLE
    // ----------------------------
    socket.on("do_not_disturb", async (data: { doNotDisturb: boolean }) => {
      try {
        const now: number = Date.now();
        const status: string = await app.redis.hGet(`${userRoom}:presence`, "status") || "offline";
        await app.redis.hSet(`${userRoom}:presence`, { doNotDisturb: data.doNotDisturb.toString() });

        if (data.doNotDisturb === false) {
          await app.redis.hSet(`${userRoom}:presence`, {
            prevStatus: status,
            status: "online",
            last_active: now.toString(),
            last_typing: now.toString()
          });
          await notifyPresence(app, userId, "online");
        }
        else
          await notifyPresence(app, userId, "offline");
      } catch (error: any) {
        app.log.error(error, "Error in do_not_disturb event");
        await app.io.to(`${userRoom}`).emit("notification", {
          type: "error",
          message: "Error in do_not_disturb event"
        });
      }
    });


    // ----------------------------
    // TYPING INDICATOR
    // ----------------------------
    socket.on("typing", async (data: { roomId: number }) => {
      try {
        const now: number = Date.now();
        const lastTypingStr: string | null = await app.redis.hGet(`${userRoom}:presence`, "last_typing");
        const status: string = await app.redis.hGet(`${userRoom}:presence`, "status") || "offline";
        const lastTyping: number = Number(lastTypingStr) || 0;
        // Prevent spamming typing events by checking last active time
        if (now - lastTyping < 9 * 1000 && status === "online")
          return;

        // Update last active time on any user activity
        if (status !== "online") {
          await app.redis.hSet(`${userRoom}:presence`, {
            prevStatus: status,
            status: "online",
            last_active: now.toString(),
            last_typing: now.toString()
          });
          await notifyPresence(app, userId, "online");
        }
        else {
          await app.redis.hSet(`${userRoom}:presence`, {
            last_active: now.toString(),
            last_typing: now.toString()
          });
        }
        // Check that the user is a participant of the room and get the other participant's info if it's a private room to check if we should show typing indicator or not based on their friendship and block status
        const room: Types.RoomWithParticipant | null = await app.prisma.room.findUnique({
          where: { id: data.roomId, isPrivate: true },
          include: {
            participants: {
              where: { leftAt: null },
              include: { user: { select: { id: true, username: true, avatarUrl: true } } }
            }
          }
        });
        if (!room)
          return;

        const currentUser: Types.SimpleUser | undefined = room.participants.find((p: Types.ParticipantWithUser) => p.user.id === userId)?.user;
        const otherUser: Types.SimpleUser | undefined = room.participants.find((p: Types.ParticipantWithUser) => p.user.id !== userId)?.user;
        // Check if the current user is blocked by the other participant in the private room
        if (!currentUser || !otherUser) {
          return;
        }
        
        // check if both users are friends in the room to show typing indicator or not
        const areFriends: Friend | null = await app.prisma.friend.findFirst({
          where: {
            OR: [
              { userId: userId, friendId: otherUser?.id },
              { userId: otherUser?.id, friendId: userId }
            ]
          }
        });
        if (!areFriends) {
          return;
        }
        // If the user is blocked by the other participant, don't show typing indicator (privacy)
        const blockedMe: Blocked | null = await app.prisma.blocked.findFirst({
          where: {
            userId: otherUser?.id,
            blockedId: userId
          }
        });
        if (blockedMe)
          return;

        await socket.to(`room:${data.roomId}`).emit("typing", { roomId: data.roomId, userId, username: currentUser?.username || "Unknown", avatarUrl: currentUser?.avatarUrl || "default.png" });
      } catch (error: any) {
        app.log.error(error, "Error in typing event");
        await app.io.to(`${userRoom}`).emit("notification", {
          type: "error",
          message: "Error in typing event"
        });
      }
    });

    // ----------------------------
    // CHAT MESSAGING
    // ----------------------------
    socket.on("send_msg", async (data: { roomId: number; content: string }) => {
      try {
        //check if user is in the socket room for the roomId to prevent fake send_msg events from clients
        const rooms: string[] = Array.from(socket.rooms);
        if (!rooms.includes(`room:${data.roomId}`)) {
          app.log.warn(`User ${userId} attempted to send message to room ${data.roomId} without being in the room`);
          return;
        }
        
        // Update last active time on any user activity
        const status: string = await app.redis.hGet(`${userRoom}:presence`, "status") || "offline";

        if (status !== "online") {
          await app.redis.hSet(`${userRoom}:presence`, {
            prevStatus: status,
            status: "online",
            last_active: Date.now().toString(),
            last_typing: (Date.now() - 9000).toString()
          });
          await notifyPresence(app, userId, "online");
        }
        else {
          await app.redis.hSet(`${userRoom}:presence`, {
            last_active: Date.now().toString(),
            last_typing: (Date.now() - 9000).toString()
          });
        }

        // Validate content
        if (!data.content || data.content.trim() === "" )
          return;
        // Validate roomId
        if (!data.roomId || isNaN(data.roomId)) {
          return;
        }
        // Check that the user is a participant of the room

        const participant: Types.ParticipantWithRoomAndUser | null = await app.prisma.participant.findFirst({
          where: {
            roomId: data.roomId,
            userId: userId,
            leftAt: null
          },
          include: {
            room: {
              select: {
                isPrivate: true,
                participants: {
                  where: {
                    userId: { not: userId },  // Others participants for private room checks
                    leftAt: null
                  },
                  select: {
                    userId: true
                  }
                }
              }
            },
            user: {
              select: {
                id: true,
                username: true,
                avatarUrl: true
              }
            }
          }
        });

        if (participant === null)
          return;

        var blockedMe: Blocked | null = null;
        if (participant.room.isPrivate) {
          // Get the IDs of the other participants in the private room
          const otherParticipantIds: number[] = participant.room.participants.map((p: { userId: number }) => p.userId);

          // Check if the user has blocked any other participant
          const blockedByMe: Blocked | null = await app.prisma.blocked.findFirst({
            where: {
              userId: userId,
              blockedId: { in: otherParticipantIds }
            }
          });

          if (blockedByMe) {
            await app.io.to(userRoom).emit("notification", {
              type: "warning", 
              message: "You have blocked your friend here, message is sent but if they respond you won't see it." 
            });
            return;
          }

          // Check if the user is blocked by any other participant
          blockedMe = await app.prisma.blocked.findFirst({
            where: {
              userId: { in: otherParticipantIds },
              blockedId: userId
            }
          });

          if (blockedMe) {
            // Silently fail - don't notify (privacy)
            return;
          }
        }

        // Prepare payload for addMessage and the io emit id generated
        // by redis stream will be used as message id in the database
        // for ordering and consistency between clients and database
        const payload: Types.MessagePayload = {
          roomId: data.roomId,
          senderId: userId,
          content: data.content,
          createdAt: Date.now(),
          username: participant?.user.username || "Unknown",
          avatarUrl: participant?.user.avatarUrl || "default.png",
          isPrivate: participant?.room.isPrivate || false
        };

        // Add to room stream for fast retrieval and archiving
        // addMessage will add redis-like id to payload for the io emit
        await app.redisStream.addMessage(payload);

        if (blockedMe)
          await app.io.to(userRoom).emit("new_msg", payload);
        else
          await app.io.to(`room:${data.roomId}`).emit("new_msg", payload);  // Emit to room via Redis adapter fastest way

      } catch (error: any) {
        app.log.error(error, "Error in send_msg event");
        await app.io.to(userRoom).emit("notification", {
          type: "error",
          message: "Message delivery failed"
        });
      }
    });

    // ----------------------------
    // CLEANUP
    // ----------------------------
    socket.on("disconnect", async () => {
      try {
        // Remove the socket from Redis
        await app.redis.sRem(redisKey, socketId);
        const left: number = await app.redis.sCard(redisKey);
  
        // inform all tabs of the user optional
        if (left === 0) {
          // await app.redis.del(redisKey); // optional
          // inform friends user is offline
          await app.redis.hSet(`${userRoom}:presence`, {
            prevStatus: "away",
            status: "offline",
            last_active: Date.now().toString()
          });
          await notifyPresence(app, userId, "offline");
          await updateUserRoomsAndCounts(app, null, userId);
        }
      } catch (error: any) {
        app.log.error(error, "Error during disconnect event");
        await app.io.to(userRoom).emit("notification", {
          type: "error",
          message: "Error during disconnect event"
        });
      }
    });

  });
}
