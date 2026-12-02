import jwt from 'jsonwebtoken';
import User from '../models/user.js';

export const socketAuthMiddleware = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
    
    if (!token) {
      socket.userId = null;
      socket.user = null;
      return next();
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    
    if (!user) {
      socket.userId = null;
      socket.user = null;
      return next();
    }
    
    socket.userId = user._id.toString();
    socket.user = user;
    next();
  } catch (error) {
    // Gracefully handle token expiration or mismatch without crashing socket handshake
    socket.userId = null;
    socket.user = null;
    next();
  }
};