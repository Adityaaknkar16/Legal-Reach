import express from 'express';
import Message from '../models/Message.js';
import Request from '../models/Request.js';
import User from '../models/user.js';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/upload.js';
import cloudinary from '../config/cloudinary.js';
import fs from 'fs';
import { generateRoomKey, decryptMessage } from '../utils/cryptoUtils.js';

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
    senderId: obj.sender?.toString(),
    text: obj.message,
    type: obj.type || (obj.fileUrl ? 'attachments' : 'text'),
    attachments: obj.attachments?.length
      ? obj.attachments
      : (obj.fileUrl ? [{ url: obj.fileUrl, name: obj.fileName || 'Attachment', mimeType: obj.fileType || 'application/octet-stream' }] : [])
  };
};

// Upload document/photo/voice attachment for chat
router.post('/upload', protect, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded" });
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
      fileType: req.file.mimetype
    });
  } catch (error) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    console.error("Chat upload error:", error);
    res.status(500).json({ message: "Failed to upload file", error: error.message });
  }
});

// Past chats with optional pagination (?page=1&limit=30)
router.get('/history/:userId', protect, async (req, res) => {
  try {
    const { userId } = req.params;
    const myId = req.user._id || req.user.id;
    const filter = {
      $or: [
        { sender: myId, receiver: userId },
        { sender: userId, receiver: myId }
      ]
    };

    if (req.query.page !== undefined) {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
      const skip = (page - 1) * limit;

      const [total, rawMessages] = await Promise.all([
        Message.countDocuments(filter),
        Message.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      ]);

      const messages = rawMessages.reverse().map(formatMessageObj);
      return res.json({
        messages,
        page,
        hasMore: skip + rawMessages.length < total,
        total
      });
    }

    const messages = await Message.find(filter).sort({ createdAt: 1 });
    res.json(messages.map(formatMessageObj));
  } catch (error) {
    console.error('Chat history error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Enriched conversation list (connected lawyers/clients + message history metadata)
router.get('/conversations', protect, async (req, res) => {
  try {
    const myId = (req.user._id || req.user.id).toString();

    const [connections, recentMessages] = await Promise.all([
      Request.find({
        $or: [{ sender: myId }, { receiver: myId }],
        status: 'accepted'
      }).populate('sender receiver', 'name email role profilePic specialization'),
      Message.find({
        $or: [{ sender: myId }, { receiver: myId }]
      }).sort({ createdAt: -1 })
    ]);

    const peerMap = new Map();
    connections.forEach((conn) => {
      const peer = conn.sender._id.toString() === myId ? conn.receiver : conn.sender;
      if (peer?._id) {
        peerMap.set(peer._id.toString(), {
          _id: peer._id.toString(),
          name: peer.name,
          email: peer.email,
          role: peer.role,
          profilePic: peer.profilePic || '',
          specialization: peer.specialization || '',
          unreadCount: 0,
          lastMessage: null
        });
      }
    });

    const missingIds = new Set();
    recentMessages.forEach((msg) => {
      const senderId = msg.sender.toString();
      const receiverId = msg.receiver.toString();
      const peerId = senderId === myId ? receiverId : senderId;
      if (!peerMap.has(peerId)) missingIds.add(peerId);
    });

    if (missingIds.size > 0) {
      const extraPeers = await User.find({ _id: { $in: Array.from(missingIds) } })
        .select('name email role profilePic specialization');
      extraPeers.forEach((peer) => {
        peerMap.set(peer._id.toString(), {
          _id: peer._id.toString(),
          name: peer.name,
          email: peer.email,
          role: peer.role,
          profilePic: peer.profilePic || '',
          specialization: peer.specialization || '',
          unreadCount: 0,
          lastMessage: null
        });
      });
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

// Existing contacts endpoint preserved
router.get('/contacts', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;
    const messages = await Message.find({
      $or: [{ sender: myId }, { receiver: myId }]
    });

    const contactIds = new Set();
    messages.forEach(msg => {
      if (msg.sender.toString() !== myId.toString()) contactIds.add(msg.sender.toString());
      if (msg.receiver.toString() !== myId.toString()) contactIds.add(msg.receiver.toString());
    });

    const contacts = await User.find({ _id: { $in: Array.from(contactIds) } }).select('name email role profilePic');
    res.json(contacts);
  } catch (error) {
    console.error('Contacts error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Existing users endpoint preserved
router.get('/users', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;
    const users = await User.find({ _id: { $ne: myId } }).select('name email role profilePic');
    res.json(users);
  } catch (error) {
    console.error('Users error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
