// ./services/get-connected-users.ts

import { FastifyInstance } from "fastify";
import { RemoteSocket } from "socket.io";

// Use a regular function, NOT an arrow function
export const getConnectedUsers = async function(app: FastifyInstance, roomName: string): Promise<number> {
    const socketsInRoom: RemoteSocket<any, any>[] = await app.io.in(roomName).fetchSockets();
    const uniqueUserIds = new Set<number>();
    socketsInRoom.forEach((s: RemoteSocket<any, any>) => {
      if (s.data && s.data.userId) {
        uniqueUserIds.add(s.data.userId);
      }
    });
    const userConnected: number = uniqueUserIds.size;
    return userConnected;
};
