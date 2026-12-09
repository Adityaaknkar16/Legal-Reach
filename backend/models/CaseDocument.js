import mongoose from 'mongoose';
import { encryptField, decryptField } from '../utils/cryptoUtils.js';

const encryptedString = {
  type: String,
  set: encryptField,
  get: decryptField
};

const caseDocumentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    set: encryptField,
    get: decryptField
  },
  fileUrl: {
    ...encryptedString,
    required: true
  },
  fileName: {
    ...encryptedString,
    required: true
  },
  fileType: {
    type: String
  },
  fileSize: {
    type: String
  },
  category: {
    type: String,
    enum: ['petition', 'evidence', 'notice', 'contract', 'id_proof', 'other'],
    default: 'other'
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  sharedWith: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  notes: {
    type: String,
    default: '',
    set: encryptField,
    get: decryptField
  }
}, {
  timestamps: true,
  toJSON: { getters: true },
  toObject: { getters: true }
});

export default mongoose.model('CaseDocument', caseDocumentSchema);
