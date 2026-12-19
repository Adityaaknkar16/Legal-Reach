import mongoose from 'mongoose';
import { encryptField, decryptField } from '../utils/cryptoUtils.js';

const encryptedString = {
  type: String,
  set: encryptField,
  get: decryptField
};

const messageSchema = new mongoose.Schema({
  conversationId: { type: String, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['text', 'voice', 'summary', 'attachments', 'appointment', 'call'],
    default: 'text'
  },
  callData: {
    callType: { type: String, enum: ['audio', 'video'] },
    status: { type: String, enum: ['completed', 'missed', 'declined'] },
    duration: { type: Number, default: 0 },
    roomId: { type: String },
    startedAt: { type: Date }
  },
  message: { type: String, default: '', set: encryptField, get: decryptField },
  audioUrl: { type: String, default: null, set: encryptField, get: decryptField },
  duration: { type: Number, default: 0 },
  stats: [{
    label: encryptedString,
    value: encryptedString,
    icon: String
  }],
  attachments: [{
    url: encryptedString,
    name: encryptedString,
    mimeType: String
  }],
  appointmentData: {
    appointmentId: String,
    date: encryptedString,
    time: encryptedString,
    title: encryptedString,
    status: String
  },
  fileUrl: encryptedString,
  fileType: { type: String },
  fileName: encryptedString,
  status: {
    type: String,
    enum: ['sent', 'delivered', 'read'],
    default: 'sent'
  },
  encrypted: { type: String },
  iv: { type: String },
  authTag: { type: String },
  isEncrypted: { type: Boolean, default: true },
  isE2EE: { type: Boolean, default: false },
  envVersion: { type: Number, default: 1 },
  deletedAt: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
}, {
  toJSON: { getters: true },
  toObject: { getters: true }
});

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ receiver: 1, status: 1 });

export default mongoose.model('Message', messageSchema);
