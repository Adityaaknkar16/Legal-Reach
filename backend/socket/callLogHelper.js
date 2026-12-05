import Call from '../models/Call.js';
import Message from '../models/Message.js';
import { isUserOnline } from './presence.js';
import { getConversationId } from './authz.js';

const formatDurationLabel = (seconds) => {
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
};

export const finalizeCallRecord = async (io, roomId, status) => {
  if (!roomId) return null;
  const call = await Call.findOne({ roomId }).sort({ createdAt: -1 });
  if (!call || call.status !== 'ongoing') return call;

  const endTime = new Date();
  const duration = status === 'completed'
    ? Math.max(0, Math.round((endTime - new Date(call.startTime)) / 1000))
    : 0;
  call.endTime = endTime;
  call.duration = duration;
  call.status = status;
  await call.save();

  const label = call.callType === 'audio' ? 'Voice call' : 'Video call';
  const summaryText =
    status === 'completed'
      ? `${label} · ${formatDurationLabel(duration)}`
      : status === 'declined'
        ? `${label} declined`
        : `Missed ${label.toLowerCase()}`;

  const conversationId = getConversationId(call.caller, call.receiver);
  const logMsg = await Message.create({
    conversationId,
    sender: call.caller,
    receiver: call.receiver,
    type: 'call',
    message: summaryText,
    duration,
    callData: {
      callType: call.callType,
      status: call.status,
      duration,
      roomId: call.roomId,
      startedAt: call.startTime
    },
    status: isUserOnline(call.receiver) ? 'delivered' : 'sent',
    isEncrypted: false,
    isE2EE: false,
    createdAt: endTime
  });

  const out = {
    ...logMsg.toObject(),
    senderId: call.caller.toString(),
    text: logMsg.message
  };
  if (io) {
    io.to(`user:${call.caller}`).emit('message:new', out);
    io.to(`user:${call.receiver}`).emit('message:new', out);
  }
  return call;
};
