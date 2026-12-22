import { io } from 'socket.io-client';
import { getApiBaseUrl, getAuthToken } from './api';

let socketInstance = null;

export function getSocket() {
  if (!socketInstance) {
    socketInstance = io(getApiBaseUrl(), {
      autoConnect: true,
      transports: ['websocket', 'polling'],
      auth: (cb) => {
        cb({ token: getAuthToken() });
      },
    });
  }
  return socketInstance;
}

export function reconnectSocketWithAuth() {
  const socket = getSocket();
  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
}
