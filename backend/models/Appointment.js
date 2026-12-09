import mongoose from 'mongoose';
import { encryptField, decryptField } from '../utils/cryptoUtils.js';

const encryptedString = {
  type: String,
  set: encryptField,
  get: decryptField
};

const appointmentSchema = new mongoose.Schema({
  client: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  lawyer: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  date: { 
    ...encryptedString,
    required: true 
  },
  time: { 
    ...encryptedString,
    required: true 
  },
  notes: { 
    type: String, 
    default: '',
    set: encryptField,
    get: decryptField
  },
  mode: {
    type: String,
    enum: ['video', 'audio', 'in-person'],
    default: 'video'
  },
  status: { 
    type: String, 
    enum: ['pending', 'confirmed', 'cancelled', 'completed'], 
    default: 'pending' 
  }
}, {
  timestamps: true,
  toJSON: { getters: true },
  toObject: { getters: true }
});

export default mongoose.model('Appointment', appointmentSchema);
