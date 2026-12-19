import jwt from 'jsonwebtoken';
import User from '../models/user.js';

export const socketAuthMiddleware = async (socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.split(' ')[1];

    if (!token || token === 'null' || token === 'undefined') {
      return next(new Error('Authentication error: token required'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select(
      '-password -otp -otpExpires -otpAttempts -otpLastSentAt -aadhaarNumber -panNumber -__v'
    );

    if (!user) {
      return next(new Error('Authentication error: user not found'));
    }

    socket.userId = user._id.toString();
    socket.user = user;
    return next();
  } catch (error) {
    return next(new Error('Authentication error: invalid or expired token'));
  }
};
