import express from 'express';
import Message from '../models/Message.js';
import Request from '../models/Request.js';
import Appointment from '../models/Appointment.js';
import User from '../models/user.js';
import { protect } from '../middleware/authMiddleware.js';
import upload, { chatUpload } from '../middleware/upload.js';
import cloudinary from '../config/cloudinary.js';
import fs from 'fs';
import { generateRoomKey, decryptMessage } from '../utils/cryptoUtils.js';
import { getConversationId, isValidId } from '../socket/authz.js';

const router = express.Router();

const formatMessageObj = (msg) => {
  const obj = msg.toObject();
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

// Upload document/photo/voice attachment for chat
router.post('/upload', protect, chatUpload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'legalreach/chat_attachments',
      resource_type: 'auto'
    });

    if (fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }

    res.json({
      fileUrl: result.secure_url,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      size: req.file.size
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    console.error('Chat upload error:', error);
    res.status(500).json({ message: 'Failed to upload file', error: error.message });
  }
});

// Enriched conversation list with unread counts and lastSeen
router.get('/conversations', protect, async (req, res) => {
  try {
    const myId = (req.user._id || req.user.id).toString();

    const [connections, appointments, recentMessages] = await Promise.all([
      Request.find({
        $or: [{ sender: myId }, { receiver: myId }],
        status: 'accepted'
      }).populate('sender receiver', 'name email role profilePic specialization lastSeen'),
      Appointment.find({
        $or: [{ client: myId }, { lawyer: myId }],
        status: { $ne: 'cancelled' }
      }).populate('client lawyer', 'name email role profilePic specialization lastSeen'),
      Message.find({
        $or: [{ sender: myId }, { receiver: myId }]
      }).sort({ createdAt: -1 })
    ]);

    const peerMap = new Map();
    const upsertPeer = (peer) => {
      if (!peer?._id) return;
      const peerId = peer._id.toString();
      if (peerId === myId || peerMap.has(peerId)) return;
      peerMap.set(peerId, {
        _id: peerId,
        conversationId: getConversationId(myId, peerId),
        name: peer.name,
        email: peer.email,
        role: peer.role,
        profilePic: peer.profilePic || '',
        specialization: peer.specialization || '',
        lastSeen: peer.lastSeen || null,
        unreadCount: 0,
        lastMessage: null
      });
    };

    connections.forEach((conn) => upsertPeer(conn.sender._id.toString() === myId ? conn.receiver : conn.sender));
    appointments.forEach((appt) => upsertPeer(appt.client._id.toString() === myId ? appt.lawyer : appt.client));

    const missingIds = new Set();
    recentMessages.forEach((msg) => {
      const peerId = msg.sender.toString() === myId ? msg.receiver.toString() : msg.sender.toString();
      if (peerId !== myId && !peerMap.has(peerId)) missingIds.add(peerId);
    });

    if (missingIds.size > 0) {
      const extraPeers = await User.find({ _id: { $in: Array.from(missingIds) } })
        .select('name email role profilePic specialization lastSeen');
      extraPeers.forEach(upsertPeer);
    }

    recentMessages.forEach((msg) => {
      const senderId = msg.sender.toString();
      const receiverId = msg.receiver.toString();
      const peerId = senderId === myId ? receiverId : senderId;
      const entry = peerMap.get(peerId);
      if (!entry) return;

      if (!entry.lastMessage) {
        entry.lastMessage = formatMessageObj(msg);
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
    console.error('Conversations error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Mark messages from senderId to current user as read
router.put('/read/:senderId', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;
    await Message.updateMany(
      { sender: req.params.senderId, receiver: myId, status: { $ne: 'read' } },
      { $set: { status: 'read' } }
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Legacy history endpoint preserved for existing callers
router.get('/history/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;
    const myId = req.user._id || req.user.id;
    const messages = await Message.find({
      $or: [
        { sender: myId, receiver: userId },
        { sender: userId, receiver: myId }
      ]
    }).sort({ createdAt: 1 });
    res.json(messages.map(formatMessageObj));
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/contacts', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;
    const messages = await Message.find({ $or: [{ sender: myId }, { receiver: myId }] });
    const contactIds = new Set();
    messages.forEach((msg) => {
      if (msg.sender.toString() !== myId.toString()) contactIds.add(msg.sender.toString());
      if (msg.receiver.toString() !== myId.toString()) contactIds.add(msg.receiver.toString());
    });
    const contacts = await User.find({ _id: { $in: Array.from(contactIds) } }).select('name email role profilePic lastSeen');
    res.json(contacts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/users', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;
    const users = await User.find({ _id: { $ne: myId } }).select('name email role profilePic lastSeen');
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: error.message });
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
    const convId = getConversationId(myId, peerId);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));

    const filter = {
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

    const docs = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1);

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const nextCursor = hasMore && sliced.length > 0
      ? sliced[sliced.length - 1].createdAt.toISOString()
      : null;

    res.json({
      messages: sliced.map(formatMessageObj),
      nextCursor,
      hasMore
    });
  } catch (error) {
    console.error('Cursor history error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
