import io from 'socket.io-client';
import { SOCKET_URL } from '../config/env';

let socketInstance = null;
let activeToken = null;

const notifySocketChange = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lr:socket-changed', { detail: { socket: socketInstance } }));
  }
};

/**
 * Creates or returns the authenticated Socket.io singleton after login.
 * Never opens a connection without a valid JWT token.
 */
export const initSocket = (token = localStorage.getItem('token')) => {
  if (!token || token === 'null' || token === 'undefined') {
    return null;
  }

  if (socketInstance && activeToken === token) {
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    notifySocketChange();
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  activeToken = token;
  socketInstance = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
    timeout: 45000,
    withCredentials: true
  });

  notifySocketChange();
  return socketInstance;
};

export const manualRetrySocket = () => {
  if (socketInstance) {
    if (socketInstance.io) {
      socketInstance.io.reconnection(true);
    }
    socketInstance.connect();
    notifySocketChange();
    return socketInstance;
  }
  return initSocket();
};

export const getSocket = () => {
  if (socketInstance) return socketInstance;
  const token = localStorage.getItem('token');
  return token ? initSocket(token) : null;
};

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  activeToken = null;
  notifySocketChange();
};
