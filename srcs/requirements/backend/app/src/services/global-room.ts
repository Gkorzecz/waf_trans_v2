// ./services/global-room.ts

import { FastifyInstance, FastifyError } from "fastify";
import { Prisma, User, FriendshipRequest } from "@prisma/client";
import bcrypt from "bcrypt"; // for password hashing
import { normalizePair } from "./normalize-pair.js"; // utility function to normalize user ID pairs for friendship requests

export async function syncGlobalRoom(app: FastifyInstance): Promise<void> {
  try {
    // Create default system user and global room if not exists
    await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<void> => {
      // Ensure system user exists
      await transaction.user.upsert({
        where: { id: 1 },
        update: {},
        create: {
          username: "system",
          email: "system@localhost.com",
          password: await bcrypt.hash("system", 10),
          avatarUrl: "",
          validated: true
        }
      });
      // Create global room if not exists
      await transaction.room.upsert({
        where: { id: 1 },
        update: {}, // Nothing to update if exists
        create: {
          isPrivate: false,
          topic: "Global Chat Room",
          creatorId: 1
        }
      });
    });
  } catch (error: any) {
    app.log.error(error, `Failed to synchronize global room and system user`);
  }
}


export async function populateDataBase(app: FastifyInstance) {
  // Hash password for all users (same password for simplicity)
  const hashedPassword: string = await bcrypt.hash("Qwerty.123", 10);
  const users: string[] = ['driss2', 'driss3', 'driss4', 'driss5', 'driss6', 'driss7', 'driss8', 'driss9', 'driss10', 'driss11', 'driss12', 'driss13', 'driss14', 'driss15', 'driss16', 'driss17', 'driss18', 'driss19', 'driss20', 'driss21', 'driss22', 'driss23', 'driss24', 'driss25', 'driss26', 'driss27', 'driss28', 'driss29', 'driss30', 'driss31', 'driss32', 'driss33', 'driss34', 'driss35', 'driss36', 'driss37', 'driss38', 'driss39', 'driss40', 'driss41', 'driss42', 'driss43', 'driss44', 'driss45', 'driss46', 'driss47', 'driss48', 'driss49', 'driss50', 'driss51', 'driss52', 'driss53', 'driss54', 'driss55', 'driss56', 'driss57', 'driss58', 'driss59', 'driss60', 'driss61', 'driss62', 'driss63', 'driss64', 'driss65', 'driss66', 'driss67', 'driss68', 'driss69', 'driss70', 'driss71', 'driss72', 'driss73', 'driss74', 'driss75', 'driss76', 'driss77', 'driss78', 'driss79', 'driss80'];
  const topics: string[] = ['Topic Sports', 'Topic Music', 'Topic Movies', 'Topic Technology', 'Topic Gaming', 'Topic Travel', 'Topic Food', 'Topic Fitness', 'Topic Books', 'Topic Art', 'Topic Science', 'Topic History', 'Topic Fashion', 'Topic Health', 'Topic Business', 'Topic Education', 'Topic Photography', 'Topic Nature', 'Topic Politics', 'Topic Cars'];

  try {
    // create transaction to injecte users and rooms
    await app.prisma.$transaction(async (transaction: Prisma.TransactionClient): Promise<void> => {
      // check if there are already users in the database to avoid duplicate entries
      const existingUsers: User | null = await transaction.user.findUnique({
        where: {id: 2}
      });
      if (existingUsers) {
        app.log.info("Users already exist in the database, skipping data population.");
        return;
      }
  
      // Create users
      for (const username of users) {
        await transaction.user.create({
          data: {
            username,
            email: `${username}@email.com`,
            password: hashedPassword,
            avatarUrl: 'default.png',
            validated: true
          }
        });
      }
  
      // inser into usersData
      const usersData: User[] = await transaction.user.findMany({
        where: {
          username: {
            in: users
          }
        },
        orderBy: { id: "asc" }
      });
  
      // Create rooms
      for (const topic of topics) {
        await transaction.room.create({
          data: {
            topic,
            isPrivate: false,
            isEmpty: false
          }
        });
      }
  
      // Get create participants for global room (roomId: 1)
      const participantsData: { userId: number; roomId: number; leftAt: null; unreadCount: number }[] = usersData.map(user => ({
        userId: user.id,
        roomId: 1,
        leftAt: null,
        unreadCount: 0
      }));
      await transaction.participant.createMany({
        data: participantsData
      });
  
      // Insert in room 1 100 messages
      const messagesData: { username: string; avatarUrl: string; content: string; senderId: number; roomId: number }[] = [];
      for (let i = 0; i < 100; i++) {
        const randomUser: User = usersData[Math.floor(Math.random() * usersData.length)];
        messagesData.push({
          username: randomUser.username,
          avatarUrl: randomUser.avatarUrl,
          content: `Message ${i + 1} from ${randomUser.username}`,
          senderId: randomUser.id,
          roomId: 1
        });
      }
  
      for (const message of messagesData) {
        const payload: {roomId: number, senderId: number, content: string, createdAt: number, /* username: string, avatarUrl: string, */ isPrivate: boolean} = {
          roomId: 1,
          senderId: message.senderId,
          content: message.content,
          createdAt: Date.now(),
          isPrivate: false
        };
  
        // Add to room stream for fast retrieval and archiving
        // addMessage will add redis-like id to payload for the io emit
        await app.redisStream.addMessage(payload);
      }
  
      // Create friendship requests from all users to user with ID 2 (driss)
      for(const user of usersData) {
        // Update user profile in Redis Hash for quick access
        await app.redis.hSet(`user:${user.id}:profile`, {
          id: user.id.toString(),
          username: user.username,
          email: user.email,
          twoFA: user.twoFA ? "true" : "false",
          apiKey: (user.apiKey ? user.apiKey : "").toString(),
          avatarUrl: user.avatarUrl
        });
  
        if (user.id === 2) {
          continue; // Skip sending friendship request from driss to himself
        }
        const senderId: number = user.id;
        // Assuming we want to send a friendship request to user with ID 2 (driss)
        const receiverId: number = 2;
  
        const { lowerId, higherId }: { lowerId: number; higherId: number } = normalizePair(senderId!, receiverId);
        await transaction.friendshipRequest.create({
          data: {
            senderId,
            receiverId,
            userId: lowerId,
            friendId: higherId,
            status: "pending" // "pending" | "accepted" | "declined"
          }
        });
      }
    });
    app.log.info("Successfully populated database!");
  } catch (error: any) {
    app.log.error(error, `Failed to populate database`);
  }
}