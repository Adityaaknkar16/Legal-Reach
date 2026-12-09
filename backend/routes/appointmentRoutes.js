import express from 'express';
import Appointment from '../models/Appointment.js';
import User from '../models/user.js';
import { protect } from '../middleware/authMiddleware.js';
import { notifyLawyerNewAppointment, notifyClientAppointmentStatus } from '../utils/emailService.js';
import { isValidId, sanitizeText } from '../socket/authz.js';

const router = express.Router();

// Get booked time slots for a specific lawyer and date (privacy-safe: returns only time strings)
router.get('/availability/:lawyerId', async (req, res) => {
  try {
    const { lawyerId } = req.params;
    const targetDate = typeof req.query.date === 'string' ? sanitizeText(req.query.date).slice(0, 40) : '';
    if (!isValidId(lawyerId) || !targetDate) {
      return res.status(400).json({ message: 'Valid lawyer ID and date query are required.' });
    }

    const lawyerAppts = await Appointment.find({
      lawyer: lawyerId,
      status: { $ne: 'cancelled' }
    }).select('date time status');

    const bookedSlots = lawyerAppts
      .filter((a) => a.date === targetDate && a.time)
      .map((a) => a.time);

    return res.json({ date: targetDate, bookedSlots: Array.from(new Set(bookedSlots)) });
  } catch (error) {
    console.error('Availability error:', error.message);
    return res.status(500).json({ message: 'Unable to check availability.' });
  }
});

// Book an appointment (Client)
router.post('/book', protect, async (req, res) => {
  try {
    const { lawyerId, date, time, notes, mode } = req.body;
    const clientId = req.user._id || req.user.id;

    if (!lawyerId || !isValidId(lawyerId) || !date || !time) {
      return res.status(400).json({ message: "Valid lawyer, date, and time are required." });
    }

    if (lawyerId.toString() === clientId.toString()) {
      return res.status(400).json({ message: "You cannot book an appointment with yourself." });
    }

    const lawyer = await User.findById(lawyerId);
    if (!lawyer || lawyer.role !== 'lawyer' || !lawyer.isVerified) {
      return res.status(404).json({ message: "Verified advocate not found." });
    }

    const cleanDate = sanitizeText(String(date)).slice(0, 40);
    const cleanTime = sanitizeText(String(time)).slice(0, 40);
    const safeMode = ['video', 'audio', 'in-person'].includes(mode) ? mode : 'video';

    const existing = await Appointment.find({ lawyer: lawyerId, status: { $ne: 'cancelled' } }).select('date time');
    if (existing.some((a) => a.date === cleanDate && a.time === cleanTime)) {
      return res.status(409).json({ message: 'That time slot is already booked. Pick another time.' });
    }

    const appointment = new Appointment({
      client: clientId,
      lawyer: lawyerId,
      date: cleanDate,
      time: cleanTime,
      mode: safeMode,
      notes: notes ? sanitizeText(String(notes)).slice(0, 1000) : '',
      status: 'pending'
    });

    await appointment.save();

    const populatedAppointment = await Appointment.findById(appointment._id)
      .populate('lawyer', 'name email specialization city officeAddress')
      .populate('client', 'name email phone');

    // Trigger asynchronous email alert to lawyer
    notifyLawyerNewAppointment({
      lawyerEmail: lawyer.email,
      lawyerName: lawyer.name,
      clientName: req.user.name || populatedAppointment.client?.name,
      clientPhone: req.user.phone || populatedAppointment.client?.phone,
      date: appointment.date,
      time: appointment.time,
      notes: appointment.notes
    }).catch(err => console.error("Email send error:", err.message));

    return res.status(201).json({
      message: "Appointment booked successfully!",
      appointment: populatedAppointment
    });
  } catch (error) {
    console.error("Booking error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

// Get user's appointments (for both client and lawyer)
router.get('/my-appointments', protect, async (req, res) => {
  try {
    const myId = req.user._id || req.user.id;
    const query = req.user.role === 'lawyer' 
      ? { lawyer: myId } 
      : { client: myId };

    const appointments = await Appointment.find(query)
      .populate('lawyer', 'name email specialization city phone officeAddress')
      .populate('client', 'name email phone')
      .sort({ createdAt: -1 });

    return res.json(appointments);
  } catch (error) {
    console.error("Fetch appointments error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

// Update appointment status (Confirm, Cancel, Complete)
router.put('/status/:id', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const { id } = req.params;
    const myId = (req.user._id || req.user.id).toString();

    if (!isValidId(id)) {
      return res.status(400).json({ message: "Invalid appointment ID." });
    }

    if (!['pending', 'confirmed', 'cancelled', 'completed'].includes(status)) {
      return res.status(400).json({ message: "Invalid status value." });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({ message: "Appointment not found." });
    }

    const isClient = appointment.client.toString() === myId;
    const isLawyer = appointment.lawyer.toString() === myId;
    if (!isClient && !isLawyer) {
      return res.status(403).json({ message: "Not authorized to update this appointment." });
    }

    if (!isLawyer && status !== 'cancelled') {
      return res.status(403).json({
        message: "Only the assigned advocate can confirm or complete consultation appointments."
      });
    }

    appointment.status = status;
    await appointment.save();

    const updated = await Appointment.findById(id)
      .populate('lawyer', 'name email specialization city phone officeAddress')
      .populate('client', 'name email phone');

    // Trigger email alert to client regarding appointment status
    if (['confirmed', 'cancelled'].includes(status) && updated.client?.email) {
      notifyClientAppointmentStatus({
        clientEmail: updated.client.email,
        clientName: updated.client.name,
        lawyerName: updated.lawyer?.name || 'Legal Counsel',
        date: updated.date,
        time: updated.time,
        status
      }).catch(err => console.error("Email send error:", err.message));
    }

    return res.json({ message: `Appointment ${status}`, appointment: updated });
  } catch (error) {
    console.error("Update appointment status error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

export default router;
