import mongoose from 'mongoose';
import { encryptField, decryptField } from '../utils/cryptoUtils.js';

const encryptedString = {
  type: String,
  set: encryptField,
  get: decryptField
};

const newLawyerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone: { ...encryptedString, required: true },

  barCouncilRegNumber: { ...encryptedString, required: true },
  stateBarCouncil: { type: String, required: true },
  yearOfEnrollment: { type: String, required: true },
  specialization: { type: String, required: true },
  officeAddress: { ...encryptedString, required: true },
  aadhaarNumber: encryptedString,
  panNumber: encryptedString,

  city: String,
  experience: String,
  bio: encryptedString,

  verificationDocuments: [{
    documentType: { 
      type: String, 
      enum: ['sanad', 'cop', 'aadhaar', 'pan', 'governmentId', 'other'],
      required: true 
    },
    documentUrl: { type: String, required: true },
    publicId: { type: String },
    format: { type: String },
    pages: { type: Number },
    uploadedAt: { type: Date, default: Date.now }
  }],

  status: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected'], 
    default: 'pending' 
  },

  rejectionReason: String,
  submittedAt: { type: Date, default: Date.now }
}, {
  toJSON: { getters: true },
  toObject: { getters: true }
});

export default mongoose.model('NewLawyer', newLawyerSchema);
