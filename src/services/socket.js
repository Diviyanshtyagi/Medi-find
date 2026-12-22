import { io } from 'socket.io-client';
import { getApiBaseUrl, getAuthToken, isServerlessMode } from './api';

let socketInstance = null;

const noopSocket = {
  connected: false,
  on() {},
  off() {},
  connect() {},
  disconnect() {},
};

export function getSocket() {
  if (isServerlessMode()) {
    return noopSocket;
  }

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
  if (isServerlessMode()) return;
  const socket = getSocket();
  if (socket.connected) {
    socket.disconnect();
  }
  socket.connect();
}
