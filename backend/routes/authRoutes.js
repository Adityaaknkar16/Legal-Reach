import 'dotenv/config';
import express from 'express';
import User from '../models/user.js';
import jwt from 'jsonwebtoken';
import bcryptjs from 'bcryptjs';
import nodemailer from 'nodemailer';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../middleware/upload.js';
import cloudinary from '../config/cloudinary.js';
import fs from 'fs';

const router = express.Router();

const getTransporter = () => {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
};

const sendOTPEmail = async (email, otp) => {
  try {
    const transporter = getTransporter();
    await transporter.sendMail({
      from: `LegalReach <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Verify Your Account - LegalReach',
      text: `Your OTP for verification is: ${otp}`
    });
    console.log(`OTP sent to ${email}`);
  } catch (error) {
    console.error('Error sending email:', error);
  }
};

const tempUsers = new Map();

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, specialization } = req.body;
    
    if (!email || !password || !name) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    
    // Case-insensitive check for existing user
    const userExists = await User.findOne({ 
      email: { $regex: new RegExp(`^${normalizedEmail}$`, 'i') } 
    });
    
    if (userExists && userExists.isVerified) {
      return res.status(400).json({ message: "An account already exists with this email. Please login." });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpires = new Date(Date.now() + 10 * 60 * 1000);

    // Save in memory cache
    tempUsers.set(normalizedEmail, {
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: role || 'client',
      specialization: specialization || '',
      otp,
      otpExpires: otpExpires.getTime()
    });

    // Also persist or update unverified user in MongoDB with hashed password
    const hashedPassword = await bcryptjs.hash(password, 10);
    if (userExists) {
      await User.findByIdAndUpdate(userExists._id, {
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: role || 'client',
        specialization: specialization || '',
        otp,
        otpExpires,
        isVerified: false
      });
    } else {
      await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: role || 'client',
        specialization: specialization || '',
        otp,
        otpExpires,
        isVerified: false
      });
    }

    await sendOTPEmail(normalizedEmail, otp);

    res.status(201).json({ message: "OTP sent to email", email: normalizedEmail });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ message: error.message || "Server Error during registration" });
  }
});

router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res.status(400).json({ message: "Email and OTP are required" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const cleanOtp = otp.toString().trim();

    const tempUser = tempUsers.get(normalizedEmail) || tempUsers.get(email);
    let user = await User.findOne({ 
      email: { $regex: new RegExp(`^${normalizedEmail}$`, 'i') } 
    });

    // Check tempUser first (in-memory)
    if (tempUser) {
      if (tempUser.otp.toString().trim() !== cleanOtp) {
        return res.status(400).json({ message: "Invalid OTP. Please check the 6-digit code sent to your email." });
      }

      if (tempUser.otpExpires < Date.now()) {
        tempUsers.delete(normalizedEmail);
        tempUsers.delete(email);
        return res.status(400).json({ message: "OTP has expired. Please click 'Resend OTP' to get a new code." });
      }

      if (user) {
        await User.findByIdAndUpdate(user._id, {
          $set: {
            name: tempUser.name,
            role: tempUser.role || user.role || 'client',
            specialization: tempUser.specialization || user.specialization || '',
            isVerified: true,
            verificationStatus: 'approved'
          },
          $unset: { otp: 1, otpExpires: 1 }
        });
      } else {
        const hashedPassword = await bcryptjs.hash(tempUser.password, 10);
        await User.create({
          name: tempUser.name,
          email: normalizedEmail,
          password: hashedPassword,
          role: tempUser.role || 'client',
          specialization: tempUser.specialization || '',
          isVerified: true,
          verificationStatus: 'approved'
        });
      }

      tempUsers.delete(normalizedEmail);
      tempUsers.delete(email);

      console.log(`✅ User ${normalizedEmail} verified successfully (tempUser)`);
      return res.status(200).json({ message: "Verification Successful! You can now log in." });
    }

    // Fallback: verify directly against MongoDB user record
    if (user) {
      if (user.isVerified) {
        return res.status(200).json({ message: "Account is already verified. Please login." });
      }

      if (!user.otp || user.otp.toString().trim() !== cleanOtp) {
        return res.status(400).json({ message: "Invalid OTP. Please check the 6-digit code sent to your email." });
      }

      if (user.otpExpires && new Date() > new Date(user.otpExpires)) {
        return res.status(400).json({ message: "OTP has expired. Please click 'Resend OTP' to get a new code." });
      }

      await User.findByIdAndUpdate(user._id, {
        $set: {
          isVerified: true,
          verificationStatus: 'approved'
        },
        $unset: { otp: 1, otpExpires: 1 }
      });

      console.log(`✅ User ${normalizedEmail} verified successfully (DB fallback)`);
      return res.status(200).json({ message: "Verification Successful! You can now log in." });
    }

    return res.status(400).json({ message: "Registration not found or expired. Please sign up again." });
  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({ message: error.message || "Server Error verifying OTP" });
  }
});

// Resend Verification OTP
router.post('/resend-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email is required to resend OTP" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const tempUser = tempUsers.get(normalizedEmail) || tempUsers.get(email);
    const user = await User.findOne({ 
      email: { $regex: new RegExp(`^${normalizedEmail}$`, 'i') } 
    });

    if (user && user.isVerified) {
      return res.status(400).json({ message: "This account is already verified. Please login." });
    }

    if (!tempUser && !user) {
      return res.status(404).json({ message: "No registration found for this email. Please sign up first." });
    }

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    const newExpires = Date.now() + 10 * 60 * 1000;

    if (tempUser) {
      tempUser.otp = newOtp;
      tempUser.otpExpires = newExpires;
      tempUsers.set(normalizedEmail, tempUser);
    }

    if (user) {
      await User.findByIdAndUpdate(user._id, {
        $set: {
          otp: newOtp,
          otpExpires: new Date(newExpires)
        }
      });


    if (new Date() > new Date(user.otpExpires)) {
      user.otp = undefined;
      user.otpExpires = undefined;
      await user.save();
      return res.status(400).json({ message: "OTP has expired. Please request a new one." });
    }

    user.password = newPassword;
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    res.json({ message: "Password reset successfully. You can now login." });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({ message: "Server Error" });
  }
});

// Get logged-in user profile
router.get('/profile', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (err) {
    console.error("Fetch profile error:", err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});

// Update profile details and optional photo
router.put('/profile', protect, upload.single('profilePic'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const { name, phone, city, bio, experience, officeAddress, specialization } = req.body;

    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (city !== undefined) user.city = city;
    if (bio !== undefined) user.bio = bio;
    if (experience !== undefined) user.experience = experience;
    if (officeAddress !== undefined) user.officeAddress = officeAddress;
    if (specialization !== undefined) user.specialization = specialization;

    if (req.file) {
      const uploadResult = await cloudinary.uploader.upload(req.file.path, {
        folder: 'legalreach/profile_pics',
        resource_type: 'image'
      });
      user.profilePic = uploadResult.secure_url;
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
    }

    await user.save();
    const updatedUser = await User.findById(user._id).select('-password');
    res.json({ message: "Profile updated successfully!", user: updatedUser });
  } catch (err) {
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    console.error("Profile update error:", err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
});

router.get('/lawyers', async (req, res) => {
  try {
    const { name, city, specialization } = req.query;
    
    let query = { role: 'lawyer', isVerified: true };
    
    if (name) {
      query.name = { $regex: name, $options: 'i' };
    }
    
    if (city) {
      query.city = { $regex: city, $options: 'i' };
    }
    
    if (specialization) {
      query.specialization = specialization;
    }
    
    const lawyers = await User.find(query).select('-password');
    res.json(lawyers);
  } catch (error) {
    console.error('Error fetching lawyers:', error);
    res.status(500).json({ message: "Server Error" });
  }
});

export default router;