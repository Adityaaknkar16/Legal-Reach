import User from '../models/user.js';

const onlineUsers = new Map();

export const isUserOnline = (userId) => {
  const sockets = onlineUsers.get(String(userId));
  return Boolean(sockets && sockets.size > 0);
};

export const getOnlineUserIds = () => Array.from(onlineUsers.keys());

export const registerPresence = (io, socket, onLastDisconnect) => {
  const userId = String(socket.userId);
  socket.join(`user:${userId}`);

  if (!onlineUsers.has(userId)) {
    onlineUsers.set(userId, new Set());
  }
  const userSockets = onlineUsers.get(userId);
  const wasOffline = userSockets.size === 0;
  userSockets.add(socket.id);

  if (wasOffline) {
    io.emit('presence', { userId, online: true });
  }

  socket.emit('presence:list', getOnlineUserIds());

  socket.on('disconnect', async () => {
    const sockets = onlineUsers.get(userId);
    if (!sockets) return;

    sockets.delete(socket.id);
    if (sockets.size === 0) {
      onlineUsers.delete(userId);
      const lastSeen = new Date();
      User.findByIdAndUpdate(userId, { lastSeen }).catch((err) =>
        console.error('Failed to update lastSeen:', err.message)
      );
      io.emit('presence', {
        userId,
        online: false,
        lastSeen: lastSeen.toISOString()
      });
      await onLastDisconnect?.(userId);
    }
  });
};
