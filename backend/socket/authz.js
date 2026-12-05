import mongoose from 'mongoose';
import Request from '../models/Request.js';
import Appointment from '../models/Appointment.js';
import Message from '../models/Message.js';

export const isValidId = (id) => Boolean(id && mongoose.Types.ObjectId.isValid(String(id)));

export const getConversationId = (userA, userB) =>
  [String(userA), String(userB)].sort().join('_');

export const sanitizeText = (value) => {
  if (typeof value !== 'string') return '';
  return value
    .replace(/\0/g, '')
    .replace(/[<>]/g, '')
    .trim();
};

export const canCommunicate = async (userA, userB) => {
  if (!isValidId(userA) || !isValidId(userB)) return false;
  if (String(userA) === String(userB)) return false;

  const [hasRequest, hasAppointment, hasMessages] = await Promise.all([
    Request.exists({
      $or: [
        { sender: userA, receiver: userB },
        { sender: userB, receiver: userA }
      ],
      status: 'accepted'
    }),
    Appointment.exists({
      $or: [
        { client: userA, lawyer: userB },
        { client: userB, lawyer: userA }
      ],
      status: { $ne: 'cancelled' }
    }),
    Message.exists({
      $or: [
        { sender: userA, receiver: userB },
        { sender: userB, receiver: userA }
      ]
    })
  ]);

  return Boolean(hasRequest || hasAppointment || hasMessages);
};
