import Message from '../models/Message.js';
import ChatEnvironment from '../models/ChatEnvironment.js';
import { isUserOnline } from './presence.js';
import { isValidId, getConversationId, sanitizeText, canCommunicate } from './authz.js';
import {
  getOrCreateChatEnvironment,
  encryptMessagePayloadWithChatEnv,
  decryptMessageObjectWithChatEnv
} from '../utils/chatVaultCrypto.js';

const ALLOWED_TYPES = new Set(['text', 'voice', 'summary', 'attachments', 'appointment', 'call']);
const ALLOWED_MIME_PREFIXES = ['image/', 'audio/', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument', 'application/octet-stream'];
const MAX_PLAIN_LEN = 2000;
const MAX_E2EE_LEN = 24000;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 10 * 1000;

const isSafeMediaUrl = (rawUrl) => {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/uploads/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && parsed.hostname === 'localhost');
  } catch {
    return false;
  }
};

const validateAttachments = (attachments) => {
  if (!Array.isArray(attachments)) return [];
  if (attachments.length > 10) {
    throw new Error('Too many attachments (max 10)');
  }
  return attachments.map((item) => {
    if (!item || !isSafeMediaUrl(item.url)) {
      throw new Error('Invalid or unsafe attachment URL');
    }
    const mime = String(item.mimeType || 'application/octet-stream');
    const allowed = ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));
    if (!allowed) {
      throw new Error(`Unsupported attachment type: ${mime}`);
    }
    if (item.size !== undefined && Number(item.size) > MAX_FILE_BYTES) {
      throw new Error('Attachment exceeds 10MB limit');
    }
    return {
      url: item.url.trim(),
      name: sanitizeText(String(item.name || 'Attachment')).slice(0, 180),
      mimeType: mime.slice(0, 100)
    };
  });
};

export const registerChatHandlers = (io, socket) => {
  const from = String(socket.userId);
  const sendTimestamps = [];

  socket.on('message:send', async (payload = {}, ack) => {
    try {
      const now = Date.now();
      while (sendTimestamps.length && now - sendTimestamps[0] > RATE_LIMIT_WINDOW_MS) {
        sendTimestamps.shift();
      }
      if (sendTimestamps.length >= RATE_LIMIT_MAX) {
        return ack?.({ ok: false, error: 'Rate limit exceeded. Slow down.' });
      }
      sendTimestamps.push(now);

      const to = String(payload.to || '');
      if (!(await canCommunicate(from, to))) {
        return ack?.({ ok: false, error: 'Unauthorized recipient' });
      }

      const msgType = ALLOWED_TYPES.has(payload.type) ? payload.type : 'text';
      const isE2EE = Boolean(payload.isE2EE);
      const rawText = String(payload.text ?? payload.message ?? '');
      const maxLen = isE2EE ? MAX_E2EE_LEN : MAX_PLAIN_LEN;
      if (rawText.length > maxLen) {
        return ack?.({ ok: false, error: `Message exceeds ${MAX_PLAIN_LEN} characters` });
      }

      const cleanText = isE2EE ? rawText.trim() : sanitizeText(rawText);
      const attachments = validateAttachments(payload.attachments);
      if (msgType === 'text' && !cleanText && attachments.length === 0) {
        return ack?.({ ok: false, error: 'Message text cannot be empty' });
      }

      const cleanAudioUrl =
        typeof payload.audioUrl === 'string' && isSafeMediaUrl(payload.audioUrl)
          ? payload.audioUrl.trim()
          : null;

      const conversationId = getConversationId(from, to);
      const status = isUserOnline(to) ? 'delivered' : 'sent';
      const chatEnv = await getOrCreateChatEnvironment(from, to);
      const payloadToStore = encryptMessagePayloadWithChatEnv(
        {
          conversationId,
          sender: from,
          receiver: to,
          type: msgType,
          message: cleanText,
          audioUrl: cleanAudioUrl,
          duration: Number(payload.duration) || 0,
          stats: Array.isArray(payload.stats) ? payload.stats.slice(0, 3) : [],
          attachments,
          appointmentData: payload.appointmentData || undefined,
          callData: payload.callData || undefined,
          fileUrl: attachments[0]?.url || null,
          fileName: attachments[0]?.name || null,
          fileType: attachments[0]?.mimeType || null,
          status,
          isEncrypted: true,
          isE2EE,
          createdAt: new Date()
        },
        chatEnv
      );

      const saved = await Message.create(payloadToStore);
      await ChatEnvironment.updateOne(
        { _id: chatEnv._id },
        { $inc: { messageCount: 1 }, $set: { lastActivityAt: new Date() } }
      ).catch(() => {});

      const decryptedObj = decryptMessageObjectWithChatEnv(saved.toObject(), chatEnv);
      const out = {
        ...decryptedObj,
        senderId: from,
        senderName: socket.user?.name || 'LegalReach User',
        text: decryptedObj.message,
        envFingerprint: chatEnv.envFingerprint,
        tempId: payload.tempId
      };

      io.to(`user:${to}`).emit('message:new', out);
      return ack?.({ ok: true, message: out });
    } catch (err) {
      return ack?.({ ok: false, error: err.message || 'Failed to send message' });
    }
  });

  socket.on('message:delivered', async (payload, ack) => {
    try {
      const { messageId } = payload || {};
      if (!isValidId(messageId)) return ack?.({ ok: false, error: 'Invalid messageId' });
      const msg = await Message.findOneAndUpdate(
        { _id: messageId, receiver: from, status: 'sent' },
        { $set: { status: 'delivered' } },
        { new: true }
      );
      if (msg) {
        io.to(`user:${msg.sender}`).emit('message:delivered', {
          messageId: msg._id.toString(),
          conversationId: msg.conversationId
        });
      }
      return ack?.({ ok: true });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('message:read', async (payload, ack) => {
    try {
      const { conversationId, peerId } = payload || {};
      const targetPeer = peerId || (typeof conversationId === 'string' ? conversationId.split('_').find((id) => id !== from) : '');
      if (!isValidId(targetPeer)) return ack?.({ ok: false, error: 'Invalid peer' });

      const convId = getConversationId(from, targetPeer);
      await Message.updateMany(
        { sender: targetPeer, receiver: from, status: { $ne: 'read' } },
        { $set: { status: 'read' } }
      );
      io.to(`user:${targetPeer}`).emit('message:read', { conversationId: convId, readerId: from });
      return ack?.({ ok: true });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('typing', async (payload, ack) => {
    const { to, isTyping } = payload || {};
    if (!(await canCommunicate(from, to))) {
      return ack?.({ ok: false, error: 'Unauthorized recipient' });
    }
    io.to(`user:${to}`).emit('typing', { from, isTyping: Boolean(isTyping) });
    return ack?.({ ok: true });
  });
};
