import express from 'express';
import CaseDocument from '../models/CaseDocument.js';
import Message from '../models/Message.js';
import ChatEnvironment from '../models/ChatEnvironment.js';
import User from '../models/user.js';
import { protect } from '../middleware/authMiddleware.js';
import { vaultUpload } from '../middleware/upload.js';
import cloudinary from '../config/cloudinary.js';
import fs from 'fs';
import { isValidId, canCommunicate, sanitizeText, getConversationId } from '../socket/authz.js';
import { decryptMessageObjectWithChatEnv } from '../utils/chatVaultCrypto.js';

const router = express.Router();
const ALLOWED_CATEGORIES = new Set(['petition', 'evidence', 'notice', 'contract', 'id_proof', 'other']);

/**
 * 1. Upload a new Case Document to the Vault
 */
router.post('/upload', protect, vaultUpload.single('file'), async (req, res) => {
  const cleanupTemp = () => {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
  };

  try {
    if (!req.file) {
      return res.status(400).json({ message: "Please select a file to upload." });
    }

    const myId = (req.user._id || req.user.id).toString();
    const { title, category, sharedWith, notes } = req.body;
    if (!title || !title.trim()) {
      cleanupTemp();
      return res.status(400).json({ message: "Document title is required." });
    }

    let safeSharedWith = null;
    if (sharedWith && String(sharedWith).trim() !== '') {
      const targetId = String(sharedWith).trim();
      if (!isValidId(targetId) || !(await canCommunicate(myId, targetId))) {
        cleanupTemp();
        return res.status(403).json({
          message: "You can only share documents with connected lawyers or clients."
        });
      }
      safeSharedWith = targetId;
    }

    // Upload to Cloudinary
    const result = await cloudinary.uploader.upload(req.file.path, {
      folder: 'legalreach/case_vault',
      resource_type: 'auto'
    });

    cleanupTemp();

    const fileSizeFormatted = req.file.size > 1024 * 1024 
      ? (req.file.size / (1024 * 1024)).toFixed(2) + ' MB'
      : (req.file.size / 1024).toFixed(0) + ' KB';

    const newDoc = new CaseDocument({
      title: sanitizeText(title).slice(0, 180) || title.trim().slice(0, 180),
      fileUrl: result.secure_url,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      fileSize: fileSizeFormatted,
      category: ALLOWED_CATEGORIES.has(category) ? category : 'other',
      uploadedBy: req.user._id,
      sharedWith: safeSharedWith,
      notes: notes ? sanitizeText(String(notes)).slice(0, 1000) : ''
    });

    await newDoc.save();

    const populated = await CaseDocument.findById(newDoc._id)
      .populate('uploadedBy', 'name email role')
      .populate('sharedWith', 'name email role');

    return res.status(201).json({
      message: "Document uploaded to Case Vault successfully!",
      document: populated
    });
  } catch (error) {
    cleanupTemp();
    console.error("Document upload error:", error.message);
    return res.status(500).json({ message: "Failed to upload document" });
  }
});

/**
 * 2. Get all Vault documents for current user (unified with chat attachments)
 */
router.get('/my-documents', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;

    // Fetch documents uploaded directly to the Vault
    const vaultDocs = await CaseDocument.find({
      $or: [{ uploadedBy: myId }, { sharedWith: myId }]
    })
      .populate('uploadedBy', 'name email role')
      .populate('sharedWith', 'name email role')
      .sort({ createdAt: -1 });

    // Also fetch unencrypted plain chat attachments (skip E2EE ciphertext) and decrypt at-rest storage wrapper
    const [chatFiles, chatEnvs] = await Promise.all([
      Message.find({
        $or: [{ sender: myId }, { receiver: myId }],
        fileUrl: { $exists: true, $ne: null },
        deletedAt: null,
        isE2EE: { $ne: true }
      })
        .populate('sender', 'name email role')
        .populate('receiver', 'name email role')
        .sort({ createdAt: -1 }),
      ChatEnvironment.find({ participants: myId })
    ]);

    const envMap = new Map();
    chatEnvs.forEach((e) => {
      if (e?.conversationId) envMap.set(e.conversationId, e);
    });

    // Format plain chat files as vault items, skipping legacy client-encrypted ciphertext blobs
    const formattedChatDocs = chatFiles
      .map((doc) => {
        const obj = doc.toObject();
        const convId = obj.conversationId || getConversationId(obj.sender?._id || obj.sender, obj.receiver?._id || obj.receiver);
        const envDoc = envMap.get(convId);
        return envDoc ? decryptMessageObjectWithChatEnv(obj, envDoc) : obj;
      })
      .filter((msg) => {
        const url = String(msg.fileUrl || '');
        const name = String(msg.fileName || '');
        const rawText = String(msg.message || '');
        return (
          url &&
          !url.endsWith('.lrenc') &&
          !name.endsWith('.lrenc') &&
          name !== 'Encrypted attachment' &&
          name !== 'Encrypted voice message' &&
          !rawText.startsWith('E2EE:')
        );
      })
      .map(msg => ({
      _id: msg._id,
      title: msg.fileName || (msg.fileType?.startsWith('image/') ? 'Chat Image' : 'Chat Attachment'),
      fileName: msg.fileName || 'Attachment',
      fileUrl: msg.fileUrl,
      fileType: msg.fileType || 'application/octet-stream',
      fileSize: 'Chat File',
      category: msg.fileType?.startsWith('image/') ? 'evidence' : 'other',
      uploadedBy: msg.sender,
      sharedWith: msg.receiver,
      notes: 'Shared via Chat Room',
      createdAt: msg.createdAt,
      isFromChat: true
    }));

    // Merge and sort chronologically
    const allDocs = [...vaultDocs, ...formattedChatDocs].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.json(allDocs);
  } catch (error) {
    console.error("Fetch documents error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

/**
 * 3. Delete a Vault document
 */
router.delete('/:id', protect, async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ message: "Invalid document ID" });
    }
    const doc = await CaseDocument.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: "Document not found" });
    }

    const myId = (req.user._id || req.user.id).toString();
    if (doc.uploadedBy.toString() !== myId) {
      return res.status(403).json({ message: "Not authorized to delete this document" });
    }

    await CaseDocument.findByIdAndDelete(req.params.id);
    return res.json({ message: "Document removed from Case Vault" });
  } catch (error) {
    console.error("Delete document error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

export default router;
