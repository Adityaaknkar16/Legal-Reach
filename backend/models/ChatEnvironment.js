import mongoose from 'mongoose';
import { encryptField, decryptField } from '../utils/cryptoUtils.js';

const encryptedString = {
  type: String,
  set: encryptField,
  get: decryptField
};

const keyHistoryEntrySchema = new mongoose.Schema(
  {
    keyVersion: { type: Number, required: true },
    envFingerprint: { type: String, required: true },
    roomSalt: { ...encryptedString, required: true },
    wrappedSecret: { type: String, required: true },
    rotatedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const chatEnvironmentSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    participants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
      }
    ],
    keyVersion: { type: Number, default: 1 },
    envFingerprint: { type: String, required: true },
    roomSalt: { ...encryptedString, required: true },
    wrappedSecret: { type: String, required: true },
    keyHistory: { type: [keyHistoryEntrySchema], default: [] },
    messageCount: { type: Number, default: 0 },
    lastActivityAt: { type: Date, default: Date.now }
  },
  {
    timestamps: true,
    toJSON: { getters: true },
    toObject: { getters: true }
  }
);

export default mongoose.model('ChatEnvironment', chatEnvironmentSchema);
