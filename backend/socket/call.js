import Call from '../models/Call.js';
import { isUserOnline } from './presence.js';
import { isValidId, canCommunicate } from './authz.js';
import { finalizeCallRecord } from './callLogHelper.js';

const activeCalls = new Map();

const clearCallPair = (userA, userB, roomId = null) => {
  const shouldDelete = (uid) => {
    if (!uid) return false;
    const key = String(uid);
    if (!roomId) return true;
    return activeCalls.get(key)?.roomId === roomId;
  };
  if (shouldDelete(userA)) activeCalls.delete(String(userA));
  if (shouldDelete(userB)) activeCalls.delete(String(userB));
};

export const handleCallDisconnect = async (io, userId) => {
  const active = activeCalls.get(String(userId));
  if (!active) return;

  clearCallPair(userId, active.peerId);
  io.to(`user:${active.peerId}`).emit('call:end', {
    from: String(userId),
    roomId: active.roomId,
    status: 'completed'
  });
  await finalizeCallRecord(io, active.roomId, 'completed').catch(() => {});
};

export const registerCallHandlers = (io, socket) => {
  const from = String(socket.userId);

  socket.on('call:invite', async (payload, ack) => {
    try {
      const {
        to,
        callType = 'video',
        offer,
        encryptedOffer,
        callerIdentityPub,
        callerKeyFp,
        callE2eePub,
        e2eeMediaCapable = false,
        e2eeVersion = null,
        roomId
      } = payload || {};
      if (!isValidId(to) || (!offer && !encryptedOffer)) {
        return ack?.({ ok: false, error: 'Recipient and WebRTC offer are required' });
      }
      if (!(await canCommunicate(from, to))) {
        return ack?.({ ok: false, error: 'Unauthorized recipient' });
      }
      if (!isUserOnline(to)) {
        return ack?.({ ok: false, reason: 'offline', error: 'User is offline' });
      }
      if (activeCalls.has(to) || activeCalls.has(from)) {
        return ack?.({ ok: false, reason: 'busy', error: 'User is on another call' });
      }

      const callRoom = roomId || `call_${from}_${to}_${Date.now()}`;
      const normalizedType = callType === 'audio' ? 'audio' : 'video';
      activeCalls.set(from, { peerId: String(to), roomId: callRoom });
      activeCalls.set(String(to), { peerId: from, roomId: callRoom });

      await Call.create({
        caller: from,
        receiver: to,
        roomId: callRoom,
        callType: normalizedType,
        status: 'ongoing',
        startTime: new Date()
      });

      io.to(`user:${to}`).emit('call:invite', {
        from,
        callerName: socket.user?.name || 'LegalReach User',
        callType: normalizedType,
        offer: offer || null,
        encryptedOffer: encryptedOffer || null,
        callerIdentityPub: callerIdentityPub || null,
        callerKeyFp: callerKeyFp || null,
        callE2eePub: callE2eePub || null,
        e2eeMediaCapable: Boolean(e2eeMediaCapable),
        e2eeVersion: e2eeVersion || null,
        roomId: callRoom
      });

      return ack?.({ ok: true, roomId: callRoom });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('call:answer', async (payload, ack) => {
    const {
      to,
      answer,
      encryptedAnswer,
      calleeIdentityPub,
      calleeKeyFp,
      callE2eePub,
      e2eeMediaActive = false,
      e2eeVersion = null,
      roomId
    } = payload || {};
    if (!isValidId(to) || (!answer && !encryptedAnswer) || !(await canCommunicate(from, to))) {
      return ack?.({ ok: false, error: 'Invalid call answer' });
    }
    if (roomId) {
      await Call.findOneAndUpdate(
        { roomId, status: 'ongoing' },
        { $set: { startTime: new Date() } }
      ).catch(() => {});
    }
    io.to(`user:${to}`).emit('call:answer', {
      from,
      answer: answer || null,
      encryptedAnswer: encryptedAnswer || null,
      calleeIdentityPub: calleeIdentityPub || null,
      calleeKeyFp: calleeKeyFp || null,
      callE2eePub: callE2eePub || null,
      e2eeMediaActive: Boolean(e2eeMediaActive),
      e2eeVersion: e2eeVersion || null,
      roomId
    });
    return ack?.({ ok: true });
  });

  socket.on('call:ice', async (payload, ack) => {
    const { to, candidate, encryptedCandidate, roomId } = payload || {};
    if (!isValidId(to) || (!candidate && !encryptedCandidate) || !(await canCommunicate(from, to))) {
      return ack?.({ ok: false, error: 'Invalid ICE candidate' });
    }
    io.to(`user:${to}`).emit('call:ice', {
      from,
      candidate: candidate || null,
      encryptedCandidate: encryptedCandidate || null,
      roomId
    });
    return ack?.({ ok: true });
  });

  socket.on('call:reject', async (payload, ack) => {
    const { to, roomId, reason = 'declined' } = payload || {};
    if (!isValidId(to) || !(await canCommunicate(from, to))) {
      return ack?.({ ok: false, error: 'Unauthorized recipient' });
    }
    if (roomId) {
      clearCallPair(from, to, roomId);
    } else {
      clearCallPair(from, to);
    }
    const callStatus = reason === 'missed' ? 'missed' : 'declined';
    await finalizeCallRecord(io, roomId, callStatus).catch(() => {});
    io.to(`user:${to}`).emit('call:reject', { from, roomId, reason: callStatus });
    return ack?.({ ok: true });
  });

  socket.on('call:busy', async (payload, ack) => {
    const { to, roomId } = payload || {};
    if (!isValidId(to) || !(await canCommunicate(from, to))) {
      return ack?.({ ok: false, error: 'Unauthorized recipient' });
    }
    clearCallPair(from, to, roomId);
    await finalizeCallRecord(io, roomId, 'missed').catch(() => {});
    io.to(`user:${to}`).emit('call:busy', { from, roomId });
    return ack?.({ ok: true });
  });

  socket.on('call:end', async (payload, ack) => {
    const { to, roomId, status = 'completed' } = payload || {};
    const peer = to || activeCalls.get(from)?.peerId;
    const targetRoom = roomId || activeCalls.get(from)?.roomId;
    clearCallPair(from, peer, targetRoom);
    const finalStatus = ['completed', 'missed', 'declined'].includes(status) ? status : 'completed';
    await finalizeCallRecord(io, targetRoom, finalStatus).catch(() => {});
    if (isValidId(peer) && (await canCommunicate(from, peer))) {
      io.to(`user:${peer}`).emit('call:end', { from, roomId: targetRoom, status: finalStatus });
    }
    return ack?.({ ok: true });
  });
};
