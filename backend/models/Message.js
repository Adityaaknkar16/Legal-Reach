import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  conversationId: { type: String, index: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  receiver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['text', 'voice', 'summary', 'attachments', 'appointment'],
    default: 'text'
  },
  message: { type: String, default: '' },
  audioUrl: { type: String, default: null },
  duration: { type: Number, default: 0 },
  stats: [{
    label: String,
    value: String,
    icon: String
  }],
  attachments: [{
    url: String,
    name: String,
    mimeType: String
  }],
  appointmentData: {
    appointmentId: String,
    date: String,
    time: String,
    title: String,
    status: String
  },
  fileUrl: { type: String },
  fileType: { type: String },
  fileName: { type: String },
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
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('Message', messageSchema);
