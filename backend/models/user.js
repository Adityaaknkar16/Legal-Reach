import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';
import { encryptField, decryptField } from '../utils/cryptoUtils.js';

const encryptedString = {
  type: String,
  set: encryptField,
  get: decryptField
};

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['client', 'lawyer', 'admin'], default: 'client' },
  specialization: String,
  city: String,
  phone: encryptedString,
  experience: String,
  bio: encryptedString,
  profilePic: { type: String, default: '' },
  barCouncilRegNumber: encryptedString,
  stateBarCouncil: String,
  yearOfEnrollment: String,
  officeAddress: encryptedString,
  aadhaarNumber: encryptedString,
  panNumber: encryptedString,
  isVerified: { type: Boolean, default: false },
  verificationStatus: { 
    type: String, 
    enum: ['pending', 'approved', 'rejected'], 
    default: 'pending' 
  },
  otp: { type: String, select: false },
  otpExpires: { type: Date, select: false },
  otpAttempts: { type: Number, default: 0, select: false },
  otpLastSentAt: { type: Date, select: false },
  lastSeen: { type: Date, default: null },
  archivedConversations: { type: [String], default: [] },
  e2eePublicKey: { type: String, default: '' },
  e2eeKeyFingerprint: { type: String, default: '' }
}, {
  timestamps: true,
  toJSON: {
    getters: true,
    transform: (_doc, ret) => {
      delete ret.password;
      delete ret.otp;
      delete ret.otpExpires;
      delete ret.otpAttempts;
      delete ret.otpLastSentAt;
      delete ret.aadhaarNumber;
      delete ret.panNumber;
      delete ret.__v;
      return ret;
    }
  },
  toObject: { getters: true }
});

userSchema.pre('save', async function() {
  // Skip if password not modified
  if (!this.isModified('password')) {
    return;
  }

  if (typeof this.password === 'string' && (this.password.startsWith('$2a$') || this.password.startsWith('$2b$'))) {
    return;
  }

  // Hash new password
  this.password = await bcryptjs.hash(this.password, 10);
});

export default mongoose.model('User', userSchema);