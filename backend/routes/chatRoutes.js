import express from 'express';
import Message from '../models/Message.js';
import ChatEnvironment from '../models/ChatEnvironment.js';
import Request from '../models/Request.js';
import Appointment from '../models/Appointment.js';
import User from '../models/user.js';
import { protect } from '../middleware/authMiddleware.js';
import upload, { chatUpload } from '../middleware/upload.js';
import cloudinary from '../config/cloudinary.js';
import fs from 'fs';
import { generateRoomKey, decryptMessage } from '../utils/cryptoUtils.js';
import {
  getOrCreateChatEnvironment,
  rotateChatEnvironment,
  serializeClientChatEnvironment,
  decryptMessageObjectWithChatEnv
} from '../utils/chatVaultCrypto.js';
import { getConversationId, isValidId, canCommunicate } from '../socket/authz.js';

const router = express.Router();

const formatMessageObj = (msg, chatEnv = null) => {
  const rawObj = msg.toObject();
  const obj = chatEnv ? decryptMessageObjectWithChatEnv(rawObj, chatEnv) : rawObj;
  if (!obj.isE2EE && obj.isEncrypted && obj.encrypted && obj.iv && obj.authTag && obj.message === '[Encrypted]') {
    const roomKey = generateRoomKey(obj.sender.toString(), obj.receiver.toString());
    const decrypted = decryptMessage({ encrypted: obj.encrypted, iv: obj.iv, authTag: obj.authTag }, roomKey);
    if (decrypted !== null) {
      obj.message = decrypted;
    }
  }
  return {
    ...obj,
    conversationId: obj.conversationId || getConversationId(obj.sender, obj.receiver),
    senderId: obj.sender?.toString(),
    text: obj.message,
    type: obj.type || (obj.fileUrl ? 'attachments' : 'text'),
    attachments: obj.attachments?.length
      ? obj.attachments
      : (obj.fileUrl ? [{ url: obj.fileUrl, name: obj.fileName || 'Attachment', mimeType: obj.fileType || 'application/octet-stream' }] : [])
  };
};

// Upload document/photo/voice/encrypted attachment for chat
router.post('/upload', protect, chatUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const isEncryptedBlob =
      req.file.mimetype === 'application/octet-stream' ||
      req.file.originalname?.toLowerCase().endsWith('.lrenc');

    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'legalreach/chat_attachments',
      resource_type: isEncryptedBlob ? 'raw' : 'auto'
    });

    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.json({
      fileUrl: result.secure_url,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      size: req.file.size,
      isE2EEBlob: isEncryptedBlob
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    console.error('Chat upload error:', error.message);
    res.status(500).json({ message: 'Failed to upload file' });
  }
});

// Authenticated CORS-safe proxy for downloading encrypted Cloudinary attachment blobs
router.get('/blob-proxy', protect, async (req, res) => {
  try {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    let parsed;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return res.status(400).json({ message: 'Invalid attachment URL' });
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') {
      return res.status(403).json({ message: 'Only verified Cloudinary attachment URLs are allowed' });
    }
    const configuredCloud = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
    if (configuredCloud && !parsed.pathname.startsWith(`/${configuredCloud}/`)) {
      return res.status(403).json({ message: 'Attachment URL does not match configured storage bucket' });
    }

    const upstream = await fetch(rawUrl);
    if (!upstream.ok) {
      return res.status(502).json({ message: 'Failed to retrieve encrypted attachment' });
    }

    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength > 25 * 1024 * 1024) {
      return res.status(413).json({ message: 'Attachment exceeds maximum allowed size' });
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.send(Buffer.from(arrayBuf));
  } catch (error) {
    console.error('Blob proxy error:', error.message);
    return res.status(500).json({ message: 'Unable to retrieve encrypted attachment' });
  }
});

// Enriched conversation list with unread counts and lastSeen
router.get('/conversations', protect, async (req, res) => {
  try {
    const myId = (req.user._id || req.user.id).toString();

    const [currentUserDoc, connections, appointments, recentMessages, chatEnvs] = await Promise.all([
      User.findById(myId).select('archivedConversations'),
      Request.find({
        $or: [{ sender: myId }, { receiver: myId }],
        status: 'accepted'
      }).populate('sender receiver', 'name email role profilePic specialization lastSeen e2eePublicKey e2eeKeyFingerprint'),
      Appointment.find({
        $or: [{ client: myId }, { lawyer: myId }],
        status: { $ne: 'cancelled' }
      }).populate('client lawyer', 'name email role profilePic specialization lastSeen e2eePublicKey e2eeKeyFingerprint'),
      Message.find({
        $or: [{ sender: myId }, { receiver: myId }],
        deletedAt: null
      }).sort({ createdAt: -1 }),
      ChatEnvironment.find({ participants: myId })
    ]);

    const envMap = new Map();
    chatEnvs.forEach((envDoc) => {
      if (envDoc?.conversationId) envMap.set(envDoc.conversationId, envDoc);
    });

    const archivedSet = new Set(Array.isArray(currentUserDoc?.archivedConversations) ? currentUserDoc.archivedConversations : []);
    const peerMap = new Map();
    const upsertPeer = (peer) => {
      if (!peer?._id) return;
      const peerId = peer._id.toString();
      if (peerId === myId || peerMap.has(peerId)) return;
      const convId = getConversationId(myId, peerId);
      const envDoc = envMap.get(convId);
      peerMap.set(peerId, {
        _id: peerId,
        conversationId: convId,
        name: peer.name,
        email: peer.email,
        role: peer.role,
        profilePic: peer.profilePic || '',
        specialization: peer.specialization || '',
        lastSeen: peer.lastSeen || null,
        e2eePublicKey: peer.e2eePublicKey || '',
        e2eeKeyFingerprint: peer.e2eeKeyFingerprint || '',
        envFingerprint: envDoc?.envFingerprint || '',
        keyVersion: envDoc?.keyVersion || 1,
        archived: archivedSet.has(peerId),
        unreadCount: 0,
        lastMessage: null
      });
    };

    connections.forEach((conn) => {
      if (!conn.sender?._id || !conn.receiver?._id) return;
      upsertPeer(conn.sender._id.toString() === myId ? conn.receiver : conn.sender);
    });
    appointments.forEach((appt) => {
      if (!appt.client?._id || !appt.lawyer?._id) return;
      upsertPeer(appt.client._id.toString() === myId ? appt.lawyer : appt.client);
    });

    const missingIds = new Set();
    recentMessages.forEach((msg) => {
      if (!msg.sender || !msg.receiver) return;
      const peerId = msg.sender.toString() === myId ? msg.receiver.toString() : msg.sender.toString();
      if (peerId !== myId && !peerMap.has(peerId)) missingIds.add(peerId);
    });

    if (missingIds.size > 0) {
      const extraPeers = await User.find({ _id: { $in: Array.from(missingIds) } })
        .select('name email role profilePic specialization lastSeen e2eePublicKey e2eeKeyFingerprint');
      extraPeers.forEach(upsertPeer);
    }

    recentMessages.forEach((msg) => {
      if (!msg.sender || !msg.receiver) return;
      const senderId = msg.sender.toString();
      const receiverId = msg.receiver.toString();
      const peerId = senderId === myId ? receiverId : senderId;
      const entry = peerMap.get(peerId);
      if (!entry) return;

      if (!entry.lastMessage) {
        entry.lastMessage = formatMessageObj(msg, envMap.get(entry.conversationId) || null);
      }
      if (receiverId === myId && msg.status !== 'read') {
        entry.unreadCount += 1;
      }
    });

    const conversations = Array.from(peerMap.values()).sort((a, b) => {
      const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return timeB - timeA;
    });

    res.json(conversations);
  } catch (error) {
    console.error('Conversations error:', error.message);
    res.status(500).json({ message: 'Failed to load conversations' });
  }
});

// Mark messages from senderId to current user as read
router.put('/read/:senderId', protect, async (req, res) => {
  try {
    if (!isValidId(req.params.senderId)) {
      return res.status(400).json({ message: 'Invalid senderId' });
    }
    const myId = req.user._id || req.user.id;
    await Message.updateMany(
      { sender: req.params.senderId, receiver: myId, status: { $ne: 'read' } },
      { $set: { status: 'read' } }
    );
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to mark messages as read' });
  }
});

// Isolated Per-Chat Cryptographic Environment (unique salt, HKDF key & stored capsule per conversation)
router.get('/env/:peerId', protect, async (req, res) => {
  try {
    const { peerId } = req.params;
    const myId = (req.user._id || req.user.id).toString();
    if (!isValidId(peerId)) {
      return res.status(400).json({ message: 'Invalid peer ID' });
    }
    if (!(await canCommunicate(myId, peerId))) {
      return res.status(403).json({ message: 'Not authorized to access this chat environment' });
    }
    const envDoc = await getOrCreateChatEnvironment(myId, peerId);
    const payload = serializeClientChatEnvironment(envDoc);
    if (!payload) {
      return res.status(500).json({ message: 'Failed to provision isolated chat environment' });
    }
    return res.json(payload);
  } catch (error) {
    console.error('Get chat env error:', error.message);
    return res.status(500).json({ message: 'Failed to load isolated chat environment' });
  }
});

router.post('/env/:peerId/rotate', protect, async (req, res) => {
  try {
    const { peerId } = req.params;
    const myId = (req.user._id || req.user.id).toString();
    if (!isValidId(peerId)) {
      return res.status(400).json({ message: 'Invalid peer ID' });
    }
    if (!(await canCommunicate(myId, peerId))) {
      return res.status(403).json({ message: 'Not authorized to rotate keys for this chat' });
    }
    const rotated = await rotateChatEnvironment(myId, peerId);
    const payload = serializeClientChatEnvironment(rotated);
    return res.json(payload);
  } catch (error) {
    console.error('Rotate chat env error:', error.message);
    return res.status(500).json({ message: 'Failed to rotate isolated chat key' });
  }
});

// Legacy history endpoint preserved for existing callers
router.get('/history/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;
    const myId = (req.user._id || req.user.id).toString();
    if (!isValidId(userId)) {
      return res.status(400).json({ message: 'Invalid user ID' });
    }
    if (!(await canCommunicate(myId, userId))) {
      return res.status(403).json({ message: 'Not authorized to access this conversation' });
    }
    const convId = getConversationId(myId, userId);
    const [messages, chatEnv] = await Promise.all([
      Message.find({
        $or: [
          { sender: myId, receiver: userId },
          { sender: userId, receiver: myId }
        ],
        deletedAt: null
      }).sort({ createdAt: 1 }),
      ChatEnvironment.findOne({ conversationId: convId })
    ]);
    return res.json(messages.map((m) => formatMessageObj(m, chatEnv)));
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch chat history' });
  }
});

router.get('/contacts', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;
    const messages = await Message.find({ $or: [{ sender: myId }, { receiver: myId }] });
    const contactIds = new Set();
    messages.forEach((msg) => {
      if (msg.sender && msg.sender.toString() !== myId.toString()) contactIds.add(msg.sender.toString());
      if (msg.receiver && msg.receiver.toString() !== myId.toString()) contactIds.add(msg.receiver.toString());
    });
    const contacts = await User.find({ _id: { $in: Array.from(contactIds) } }).select('name email role profilePic lastSeen e2eePublicKey e2eeKeyFingerprint');
    return res.json(contacts);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load contacts' });
  }
});

router.get('/users', protect, async (req, res) => {
  try {
    const myId = (req.user._id || req.user.id).toString();
    if (req.user.role === 'admin') {
      const users = await User.find({ _id: { $ne: myId } }).select('name email role profilePic lastSeen e2eePublicKey e2eeKeyFingerprint');
      return res.json(users);
    }

    const [connections, appointments, messages] = await Promise.all([
      Request.find({
        $or: [{ sender: myId }, { receiver: myId }],
        status: 'accepted'
      }).select('sender receiver'),
      Appointment.find({
        $or: [{ client: myId }, { lawyer: myId }],
        status: { $ne: 'cancelled' }
      }).select('client lawyer'),
      Message.find({ $or: [{ sender: myId }, { receiver: myId }] }).select('sender receiver')
    ]);

    const allowedPeerIds = new Set();
    connections.forEach((c) => {
      const peerId = c.sender?.toString() === myId ? c.receiver?.toString() : c.sender?.toString();
      if (peerId && peerId !== myId) allowedPeerIds.add(peerId);
    });
    appointments.forEach((a) => {
      const peerId = a.client?.toString() === myId ? a.lawyer?.toString() : a.client?.toString();
      if (peerId && peerId !== myId) allowedPeerIds.add(peerId);
    });
    messages.forEach((m) => {
      const peerId = m.sender?.toString() === myId ? m.receiver?.toString() : m.sender?.toString();
      if (peerId && peerId !== myId) allowedPeerIds.add(peerId);
    });

    const users = await User.find({ _id: { $in: Array.from(allowedPeerIds) } }).select(
      'name email role profilePic lastSeen e2eePublicKey e2eeKeyFingerprint'
    );
    return res.json(users);
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch authorized users' });
  }
});

// Cursor-paginated conversation history (newest first)
router.get('/:conversationId', protect, async (req, res) => {
  try {
    const myId = (req.user._id || req.user.id).toString();
    const rawParam = req.params.conversationId;
    const parts = rawParam.includes('_') ? rawParam.split('_') : [myId, rawParam];

    if (parts.length !== 2 || !isValidId(parts[0]) || !isValidId(parts[1])) {
      return res.status(400).json({ message: 'Invalid conversationId' });
    }
    if (!parts.includes(myId)) {
      return res.status(403).json({ message: 'Not authorized to view this conversation' });
    }

    const peerId = parts[0] === myId ? parts[1] : parts[0];
    if (!(await canCommunicate(myId, peerId))) {
      return res.status(403).json({ message: 'Not authorized to access this conversation' });
    }
    const convId = getConversationId(myId, peerId);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));

    const filter = {
      deletedAt: null,
      $or: [
        { conversationId: convId },
        { sender: myId, receiver: peerId },
        { sender: peerId, receiver: myId }
      ]
    };

    if (req.query.cursor) {
      const cursorDate = new Date(req.query.cursor);
      if (Number.isNaN(cursorDate.getTime())) {
        return res.status(400).json({ message: 'Invalid cursor timestamp' });
      }
      filter.createdAt = { $lt: cursorDate };
    }

    const [docs, chatEnv] = await Promise.all([
      Message.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit + 1),
      ChatEnvironment.findOne({ conversationId: convId })
    ]);

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const nextCursor = hasMore && sliced.length > 0
      ? sliced[sliced.length - 1].createdAt.toISOString()
      : null;

    return res.json({
      messages: sliced.map((m) => formatMessageObj(m, chatEnv)),
      nextCursor,
      hasMore
    });
  } catch (error) {
    console.error('Cursor history error:', error.message);
    return res.status(500).json({ message: 'Failed to load messages' });
  }
});

// Archive or unarchive a peer conversation for the authenticated user (supports Undo)
router.put('/archive/:peerId', protect, async (req, res) => {
  try {
    const { peerId } = req.params;
    const myId = (req.user._id || req.user.id).toString();
    if (!isValidId(peerId)) {
      return res.status(400).json({ message: 'Invalid peer ID' });
    }
    const archived = req.body?.archived !== false;
    const op = archived
      ? { $addToSet: { archivedConversations: String(peerId) } }
      : { $pull: { archivedConversations: String(peerId) } };
    await User.findByIdAndUpdate(myId, op);
    return res.json({ success: true, peerId: String(peerId), archived });
  } catch (error) {
    console.error('Archive error:', error.message);
    return res.status(500).json({ message: 'Failed to update archive state' });
  }
});

// Soft-delete sender message (supports 5s Undo restore)
router.delete('/message/:messageId', protect, async (req, res) => {
  try {
    const { messageId } = req.params;
    const myId = (req.user._id || req.user.id).toString();
    if (!isValidId(messageId)) {
      return res.status(400).json({ message: 'Invalid message ID' });
    }
    const msg = await Message.findById(messageId);
    if (!msg) return res.status(404).json({ message: 'Message not found' });
    if (msg.sender.toString() !== myId) {
      return res.status(403).json({ message: 'Only the sender can delete this message' });
    }
    msg.deletedAt = new Date();
    await msg.save();
    return res.json({ success: true, messageId });
  } catch (error) {
    console.error('Delete message error:', error.message);
    return res.status(500).json({ message: 'Failed to delete message' });
  }
});

router.post('/message/:messageId/restore', protect, async (req, res) => {
  try {
    const { messageId } = req.params;
    const myId = (req.user._id || req.user.id).toString();
    if (!isValidId(messageId)) {
      return res.status(400).json({ message: 'Invalid message ID' });
    }
    const msg = await Message.findById(messageId);
    if (!msg) return res.status(404).json({ message: 'Message not found' });
    if (msg.sender.toString() !== myId) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    msg.deletedAt = null;
    await msg.save();
    const convId = msg.conversationId || getConversationId(msg.sender, msg.receiver);
    const chatEnv = await ChatEnvironment.findOne({ conversationId: convId });
    return res.json({ success: true, message: formatMessageObj(msg, chatEnv) });
  } catch (error) {
    console.error('Restore message error:', error.message);
    return res.status(500).json({ message: 'Failed to restore message' });
  }
});

export default router;
