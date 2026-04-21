import { io } from 'socket.io-client';

const SOCKET_URL = window.location.origin + '/';

export const socket = io(SOCKET_URL, {
  path: '/ws',
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 5000,
  withCredentials: true,
  reconnectionDelayMax: 5000,
  autoConnect: false,
  transports: ['websocket'],
});
