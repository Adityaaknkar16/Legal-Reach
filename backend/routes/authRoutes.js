import "dotenv/config";
import express from "express";
import { authLimiter } from "../middleware/rateLimiters.js";
import { validateBody } from "../middleware/validate.js";
import {
  registerSchema,
  loginSchema,
  verifyOtpSchema,
  emailOnlySchema,
  resetPasswordSchema,
} from "../validators/schemas.js";
import crypto from "crypto";
import User from "../models/user.js";
import jwt from "jsonwebtoken";
import bcryptjs from "bcryptjs";
import { protect } from "../middleware/authMiddleware.js";
import upload from "../middleware/upload.js";
import cloudinary from "../config/cloudinary.js";
import fs from "fs";
import { isValidId, canCommunicate } from "../socket/authz.js";
import { createMailTransporter, hasEmailConfig } from "../utils/emailService.js";

const router = express.Router();

const RUNTIME_OTP_FALLBACK = crypto.randomBytes(32).toString("hex");
const getOtpSecret = () =>
  process.env.OTP_SECRET || process.env.JWT_SECRET || RUNTIME_OTP_FALLBACK;
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // 30 seconds

const generateOTP = () => crypto.randomInt(100000, 1000000).toString();

const hashOTP = (otp, email) => {
  return crypto
    .createHmac("sha256", getOtpSecret())
    .update(`${email.toLowerCase().trim()}:${otp.toString().trim()}`)
    .digest("hex");
};

const verifyOTPHash = (inputOtp, email, storedHash) => {
  if (!inputOtp || !storedHash) return false;
  const candidateHash = hashOTP(inputOtp, email);
  const bufA = Buffer.from(candidateHash, "hex");
  const bufB = Buffer.from(storedHash, "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sendOTPEmail = async (email, otp, purpose = "verification") => {
  if (!hasEmailConfig()) {
    throw new Error("Email delivery credentials (EMAIL_USER / EMAIL_PASS) are not configured");
  }
  const transporter = createMailTransporter();
  const isReset = purpose === "reset";
  await transporter.sendMail({
    from: `LegalReach <${process.env.EMAIL_USER}>`,
    to: email,
    subject: isReset
      ? "Password Reset Code - LegalReach"
      : "Verify Your Account - LegalReach",
    text: isReset
      ? `Your password reset OTP is: ${otp}. It is valid for 10 minutes. Do not share this code with anyone.`
      : `Your verification OTP is: ${otp}. It is valid for 10 minutes. Do not share this code with anyone.`,
  });
};

const tempUsers = new Map();
const pruneTempUsers = () => {
  const now = Date.now();
  for (const [key, record] of tempUsers.entries()) {
    if (!record || record.otpExpires < now) {
      tempUsers.delete(key);
    }
  }
  if (tempUsers.size > 1000) {
    const excess = tempUsers.size - 1000;
    let deleted = 0;
    for (const key of tempUsers.keys()) {
      tempUsers.delete(key);
      deleted += 1;
      if (deleted >= excess) break;
    }
  }
};

// Register new user and dispatch OTP via email only (never in HTTP response)
router.post(
  "/register",
  authLimiter,
  validateBody(registerSchema),
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const { name, email, password, role } = req.body;

      if (!email || !password || !name) {
        return res
          .status(400)
          .json({ message: "Name, email, and password are required" });
      }

      if (role === "lawyer" || role === "admin") {
        return res.status(400).json({
          message:
            "Advocates must register through Bar Council KYC verification at /lawyer-register.",
        });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const safeRole = "client";
      const emailRegex = new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i");

      const userExists = await User.findOne({
        email: { $regex: emailRegex },
      }).select("+otpLastSentAt");

      if (userExists && userExists.isVerified) {
        return res
          .status(400)
          .json({
            message: "An account already exists with this email. Please login.",
          });
      }

      pruneTempUsers();
      const existingTemp = tempUsers.get(normalizedEmail);
      const lastSent =
        existingTemp?.lastSentAt ||
        (userExists?.otpLastSentAt
          ? new Date(userExists.otpLastSentAt).getTime()
          : 0);
      if (lastSent && Date.now() - lastSent < OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil(
          (OTP_RESEND_COOLDOWN_MS - (Date.now() - lastSent)) / 1000,
        );
        return res
          .status(429)
          .json({
            message: `Please wait ${waitSec} seconds before requesting another OTP.`,
          });
      }

      const otp = generateOTP();
      const otpHash = hashOTP(otp, normalizedEmail);
      const now = Date.now();
      const otpExpires = new Date(now + OTP_EXPIRY_MS);

      const hashedPassword = await bcryptjs.hash(password, 10);

      // Store only hashed OTP and hashed password in memory cache
      tempUsers.set(normalizedEmail, {
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: safeRole,
        otpHash,
        otpExpires: otpExpires.getTime(),
        attempts: 0,
        lastSentAt: now,
      });

      if (userExists) {
        await User.findByIdAndUpdate(userExists._id, {
          name: name.trim(),
          email: normalizedEmail,
          password: hashedPassword,
          role: safeRole,
          otp: otpHash,
          otpExpires,
          otpAttempts: 0,
          otpLastSentAt: new Date(now),
          isVerified: false,
        });
      } else {
        await User.create({
          name: name.trim(),
          email: normalizedEmail,
          password: hashedPassword,
          role: safeRole,
          otp: otpHash,
          otpExpires,
          otpAttempts: 0,
          otpLastSentAt: new Date(now),
          isVerified: false,
        });
      }

      await sendOTPEmail(normalizedEmail, otp, "verification");

      return res
        .status(201)
        .json({ message: "Verification code sent to your email." });
    } catch (error) {
      console.error("Register error:", error.message);
      return res
        .status(500)
        .json({
          message:
            "Unable to complete registration or send OTP. Please try again.",
        });
    }
  },
);

// Verify registration OTP
router.post(
  "/verify-otp",
  authLimiter,
  validateBody(verifyOtpSchema),
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const { email, otp } = req.body;
      if (!email || !otp) {
        return res.status(400).json({ message: "Email and OTP are required" });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const cleanOtp = otp.toString().trim();
      const emailRegex = new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i");

      const tempUser = tempUsers.get(normalizedEmail);
      const user = await User.findOne({ email: { $regex: emailRegex } }).select(
        "+otp +otpExpires +otpAttempts",
      );

      if (tempUser) {
        if (tempUser.otpExpires < Date.now()) {
          tempUsers.delete(normalizedEmail);
          return res
            .status(400)
            .json({
              message:
                "OTP has expired. Please click 'Resend Code' to get a new one.",
            });
        }

        if (tempUser.attempts >= OTP_MAX_ATTEMPTS) {
          tempUsers.delete(normalizedEmail);
          if (user) {
            await User.findByIdAndUpdate(user._id, {
              $unset: { otp: 1, otpExpires: 1 },
              $set: { otpAttempts: 0 },
            });
          }
          return res
            .status(429)
            .json({
              message: "Too many incorrect attempts. Please request a new OTP.",
            });
        }

        if (!verifyOTPHash(cleanOtp, normalizedEmail, tempUser.otpHash)) {
          tempUser.attempts += 1;
          tempUsers.set(normalizedEmail, tempUser);
          if (user) {
            await User.findByIdAndUpdate(user._id, {
              $inc: { otpAttempts: 1 },
            });
          }
          return res
            .status(400)
            .json({
              message:
                "Invalid OTP. Please check the 6-digit code sent to your email.",
            });
        }

        if (user) {
          if (user.role === "lawyer" || user.role === "admin") {
            tempUsers.delete(normalizedEmail);
            return res.status(403).json({
              message:
                "Advocate accounts require Admin KYC approval rather than email OTP verification.",
            });
          }
          await User.findByIdAndUpdate(user._id, {
            $set: {
              name: tempUser.name,
              password: tempUser.password,
              role: "client",
              isVerified: true,
              verificationStatus: "approved",
            },
            $unset: { otp: 1, otpExpires: 1, otpAttempts: 1, otpLastSentAt: 1 },
          });
        } else {
          await User.create({
            name: tempUser.name,
            email: normalizedEmail,
            password: tempUser.password,
            role: "client",
            isVerified: true,
            verificationStatus: "approved",
          });
        }

        tempUsers.delete(normalizedEmail);
        return res
          .status(200)
          .json({ message: "Verification Successful! You can now log in." });
      }

      if (user) {
        if (user.role === "lawyer" || user.role === "admin") {
          return res.status(403).json({
            message:
              "Advocate accounts require Admin KYC approval rather than email OTP verification.",
          });
        }

        if (user.isVerified) {
          return res
            .status(200)
            .json({ message: "Account is already verified. Please login." });
        }

        if (!user.otp || !user.otpExpires) {
          return res
            .status(400)
            .json({
              message:
                "No active OTP found. Please request a new verification code.",
            });
        }

        if (new Date() > new Date(user.otpExpires)) {
          await User.findByIdAndUpdate(user._id, {
            $unset: { otp: 1, otpExpires: 1 },
            $set: { otpAttempts: 0 },
          });
          return res
            .status(400)
            .json({
              message:
                "OTP has expired. Please click 'Resend Code' to get a new one.",
            });
        }

        if ((user.otpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
          await User.findByIdAndUpdate(user._id, {
            $unset: { otp: 1, otpExpires: 1 },
            $set: { otpAttempts: 0 },
          });
          return res
            .status(429)
            .json({
              message: "Too many incorrect attempts. Please request a new OTP.",
            });
        }

        if (!verifyOTPHash(cleanOtp, normalizedEmail, user.otp)) {
          await User.findByIdAndUpdate(user._id, { $inc: { otpAttempts: 1 } });
          return res
            .status(400)
            .json({
              message:
                "Invalid OTP. Please check the 6-digit code sent to your email.",
            });
        }

        await User.findByIdAndUpdate(user._id, {
          $set: {
            isVerified: true,
            verificationStatus: "approved",
          },
          $unset: { otp: 1, otpExpires: 1, otpAttempts: 1, otpLastSentAt: 1 },
        });

        return res
          .status(200)
          .json({ message: "Verification Successful! You can now log in." });
      }

      return res
        .status(400)
        .json({
          message: "Registration not found or expired. Please sign up again.",
        });
    } catch (error) {
      console.error("Verify OTP error:", error.message);
      return res.status(500).json({ message: "Server Error verifying OTP" });
    }
  },
);

// Resend Verification OTP (dispatched via email only, never returned in response)
router.post(
  "/resend-otp",
  authLimiter,
  validateBody(emailOnlySchema),
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const { email } = req.body;
      if (!email) {
        return res
          .status(400)
          .json({ message: "Email is required to resend OTP" });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const emailRegex = new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i");

      const tempUser = tempUsers.get(normalizedEmail);
      const user = await User.findOne({ email: { $regex: emailRegex } }).select(
        "+otpLastSentAt",
      );

      if (user && user.isVerified) {
        return res
          .status(400)
          .json({ message: "This account is already verified. Please login." });
      }

      if (!tempUser && !user) {
        return res
          .status(404)
          .json({
            message:
              "No registration found for this email. Please sign up first.",
          });
      }

      const lastSent =
        tempUser?.lastSentAt ||
        (user?.otpLastSentAt ? new Date(user.otpLastSentAt).getTime() : 0);
      if (lastSent && Date.now() - lastSent < OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil(
          (OTP_RESEND_COOLDOWN_MS - (Date.now() - lastSent)) / 1000,
        );
        return res
          .status(429)
          .json({
            message: `Please wait ${waitSec} seconds before requesting a new OTP.`,
          });
      }

      const newOtp = generateOTP();
      const newOtpHash = hashOTP(newOtp, normalizedEmail);
      const now = Date.now();
      const newExpires = now + OTP_EXPIRY_MS;

      if (tempUser) {
        tempUser.otpHash = newOtpHash;
        tempUser.otpExpires = newExpires;
        tempUser.attempts = 0;
        tempUser.lastSentAt = now;
        tempUsers.set(normalizedEmail, tempUser);
      }

      if (user) {
        await User.findByIdAndUpdate(user._id, {
          $set: {
            otp: newOtpHash,
            otpExpires: new Date(newExpires),
            otpAttempts: 0,
            otpLastSentAt: new Date(now),
          },
        });
      }

      await sendOTPEmail(normalizedEmail, newOtp, "verification");

      return res
        .status(200)
        .json({
          message:
            "A new 6-digit verification code has been sent to your email.",
        });
    } catch (error) {
      console.error("Resend OTP error:", error.message);
      return res
        .status(500)
        .json({ message: "Failed to resend OTP email. Please try again." });
    }
  },
);

// Login
router.post(
  "/login",
  authLimiter,
  validateBody(loginSchema),
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res
          .status(400)
          .json({ message: "Email and password are required" });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const emailRegex = new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i");
      const user = await User.findOne({ email: { $regex: emailRegex } });

      if (!user) {
        return res.status(400).json({ message: "Invalid credentials" });
      }

      const isMatch = await bcryptjs.compare(password, user.password);
      if (!isMatch) {
        return res.status(400).json({ message: "Invalid credentials" });
      }

      if (user.role === "lawyer" && !user.isVerified) {
        return res.status(403).json({
          message:
            "Your account is pending admin approval. Please check your email for updates.",
        });
      }

      if (user.role === "client" && !user.isVerified) {
        return res.status(403).json({
          message:
            "Please verify your email with the OTP sent to you before logging in.",
        });
      }

      if (!process.env.JWT_SECRET) {
        return res
          .status(500)
          .json({ message: "Authentication service is not configured" });
      }

      const token = jwt.sign(
        { id: user._id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: "30d" },
      );

      return res.json({
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          isVerified: user.isVerified,
          profilePic: user.profilePic || "",
          e2eePublicKey: user.e2eePublicKey || "",
          e2eeKeyFingerprint: user.e2eeKeyFingerprint || "",
        },
      });
    } catch (error) {
      console.error("Login error:", error.message);
      return res.status(500).json({ message: "Server Error" });
    }
  },
);

// Request Password Reset OTP (dispatched via email only, never returned in response)
router.post(
  "/forgot-password",
  authLimiter,
  validateBody(emailOnlySchema),
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email is required" });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const emailRegex = new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i");
      const user = await User.findOne({ email: { $regex: emailRegex } }).select(
        "+otpLastSentAt",
      );

      if (!user) {
        return res
          .status(404)
          .json({ message: "No account found with this email address." });
      }

      const lastSent = user.otpLastSentAt
        ? new Date(user.otpLastSentAt).getTime()
        : 0;
      if (lastSent && Date.now() - lastSent < OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil(
          (OTP_RESEND_COOLDOWN_MS - (Date.now() - lastSent)) / 1000,
        );
        return res
          .status(429)
          .json({
            message: `Please wait ${waitSec} seconds before requesting another OTP.`,
          });
      }

      const otp = generateOTP();
      const otpHash = hashOTP(otp, normalizedEmail);
      const now = Date.now();
      const otpExpires = new Date(now + OTP_EXPIRY_MS);

      await User.findByIdAndUpdate(user._id, {
        $set: {
          otp: otpHash,
          otpExpires,
          otpAttempts: 0,
          otpLastSentAt: new Date(now),
        },
      });

      await sendOTPEmail(normalizedEmail, otp, "reset");

      return res
        .status(200)
        .json({
          message: "A 6-digit verification code has been sent to your email.",
        });
    } catch (error) {
      console.error("Forgot password error:", error.message);
      return res
        .status(500)
        .json({
          message: "Failed to send password reset code. Please try again.",
        });
    }
  },
);

// Verify OTP and Reset Password
router.post(
  "/reset-password",
  authLimiter,
  validateBody(resetPasswordSchema),
  async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const { email, otp, newPassword } = req.body;
      if (!email || !otp || !newPassword) {
        return res
          .status(400)
          .json({ message: "Email, OTP, and new password are required." });
      }

      if (newPassword.length < 6) {
        return res
          .status(400)
          .json({ message: "Password must be at least 6 characters long." });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const cleanOtp = otp.toString().trim();
      const emailRegex = new RegExp(`^${escapeRegex(normalizedEmail)}$`, "i");

      const user = await User.findOne({ email: { $regex: emailRegex } }).select(
        "+otp +otpExpires +otpAttempts",
      );

      if (!user || !user.otp || !user.otpExpires) {
        return res
          .status(400)
          .json({
            message:
              "Invalid or expired reset request. Please request a new OTP.",
          });
      }

      if (new Date() > new Date(user.otpExpires)) {
        await User.findByIdAndUpdate(user._id, {
          $unset: { otp: 1, otpExpires: 1 },
          $set: { otpAttempts: 0 },
        });
        return res
          .status(400)
          .json({ message: "OTP has expired. Please request a new one." });
      }

      if ((user.otpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
        await User.findByIdAndUpdate(user._id, {
          $unset: { otp: 1, otpExpires: 1 },
          $set: { otpAttempts: 0 },
        });
        return res
          .status(429)
          .json({
            message: "Too many incorrect attempts. Please request a new OTP.",
          });
      }

      if (!verifyOTPHash(cleanOtp, normalizedEmail, user.otp)) {
        await User.findByIdAndUpdate(user._id, { $inc: { otpAttempts: 1 } });
        return res
          .status(400)
          .json({
            message:
              "Invalid OTP. Please check the 6-digit code sent to your email.",
          });
      }

      const hashedPassword = await bcryptjs.hash(newPassword, 10);

      await User.findByIdAndUpdate(user._id, {
        $set: { password: hashedPassword },
        $unset: { otp: 1, otpExpires: 1, otpAttempts: 1, otpLastSentAt: 1 },
      });

      return res
        .status(200)
        .json({ message: "Password reset successfully. You can now login." });
    } catch (error) {
      console.error("Reset password error:", error.message);
      return res.status(500).json({ message: "Server Error" });
    }
  },
);

// Get logged-in user profile
router.get("/profile", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "-password -otp -otpExpires -otpAttempts -otpLastSentAt -aadhaarNumber -panNumber -__v",
    );
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json(user);
  } catch (err) {
    console.error("Fetch profile error:", err.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

// Update profile details and optional photo
router.put(
  "/profile",
  protect,
  upload.single("profilePic"),
  async (req, res) => {
    try {
      const user = await User.findById(req.user._id);
      if (!user) return res.status(404).json({ message: "User not found" });

      const {
        name,
        phone,
        city,
        bio,
        experience,
        officeAddress,
        specialization,
      } = req.body;

      if (typeof name === "string" && name.trim())
        user.name = name.trim().slice(0, 100);
      if (phone !== undefined) user.phone = String(phone).trim().slice(0, 30);
      if (city !== undefined) user.city = String(city).trim().slice(0, 100);
      if (bio !== undefined) user.bio = String(bio).trim().slice(0, 2000);
      if (experience !== undefined)
        user.experience = String(experience).trim().slice(0, 50);
      if (officeAddress !== undefined)
        user.officeAddress = String(officeAddress).trim().slice(0, 500);
      if (specialization !== undefined && user.role === "lawyer") {
        user.specialization = String(specialization).trim().slice(0, 100);
      }

      if (req.file) {
        const uploadResult = await cloudinary.uploader.upload(req.file.path, {
          folder: "legalreach/profile_pics",
          resource_type: "image",
        });
        user.profilePic = uploadResult.secure_url;
        if (fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
      }

      await user.save();
      const updatedUser = await User.findById(user._id).select(
        "-password -otp -otpExpires -otpAttempts -otpLastSentAt -aadhaarNumber -panNumber -__v",
      );
      return res.json({
        message: "Profile updated successfully!",
        user: updatedUser,
      });
    } catch (err) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      console.error("Profile update error:", err.message);
      return res.status(500).json({ message: "Server Error" });
    }
  },
);

router.get("/lawyers", async (req, res) => {
  try {
    const { name, city, specialization } = req.query;

    let query = { role: "lawyer", isVerified: true };

    if (name) {
      query.name = { $regex: escapeRegex(name), $options: "i" };
    }

    if (city) {
      query.city = { $regex: escapeRegex(city), $options: "i" };
    }

    if (specialization) {
      query.specialization = specialization;
    }

    const lawyers = await User.find(query).select(
      "name email role specialization city phone experience bio profilePic barCouncilRegNumber stateBarCouncil yearOfEnrollment officeAddress isVerified verificationStatus e2eePublicKey e2eeKeyFingerprint createdAt",
    );
    return res.json(lawyers);
  } catch (error) {
    console.error("Error fetching lawyers:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

// Publish or rotate the authenticated user's ECDH P-256 public identity key
router.put("/e2ee-key", protect, async (req, res) => {
  try {
    const rawKey = req.body?.publicKey;
    const parsed = typeof rawKey === "string" ? JSON.parse(rawKey) : rawKey;

    if (
      !parsed ||
      typeof parsed !== "object" ||
      parsed.kty !== "EC" ||
      parsed.crv !== "P-256" ||
      typeof parsed.x !== "string" ||
      typeof parsed.y !== "string" ||
      parsed.x.length < 20 ||
      parsed.y.length < 20 ||
      parsed.x.length > 128 ||
      parsed.y.length > 128 ||
      parsed.d !== undefined
    ) {
      return res
        .status(400)
        .json({
          message:
            "Valid EC P-256 public JWK (without private parameters) is required.",
        });
    }

    const normalizedJwk = JSON.stringify({
      kty: "EC",
      crv: "P-256",
      x: parsed.x,
      y: parsed.y,
      ext: true,
    });
    const fingerprint = crypto
      .createHash("sha256")
      .update(`${parsed.x}.${parsed.y}`)
      .digest("hex")
      .slice(0, 16)
      .toUpperCase();

    const myId = req.user._id || req.user.id;
    await User.findByIdAndUpdate(myId, {
      $set: {
        e2eePublicKey: normalizedJwk,
        e2eeKeyFingerprint: fingerprint,
      },
    });

    return res.json({
      e2eePublicKey: normalizedJwk,
      e2eeKeyFingerprint: fingerprint,
    });
  } catch (error) {
    console.error("Publish E2EE key error:", error.message);
    return res
      .status(400)
      .json({ message: "Invalid E2EE public key payload." });
  }
});

// Retrieve an authorized peer's ECDH P-256 public identity key for chat/call encryption
router.get("/e2ee-key/:userId", protect, async (req, res) => {
  try {
    const { userId } = req.params;
    const myId = (req.user._id || req.user.id).toString();
    if (!isValidId(userId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }

    if (
      userId !== myId &&
      req.user.role !== "admin" &&
      !(await canCommunicate(myId, userId))
    ) {
      return res
        .status(403)
        .json({ message: "Not authorized to access this encryption key." });
    }

    const peer = await User.findById(userId).select(
      "e2eePublicKey e2eeKeyFingerprint",
    );
    if (!peer) {
      return res.status(404).json({ message: "User not found." });
    }

    return res.json({
      userId,
      e2eePublicKey: peer.e2eePublicKey || "",
      e2eeKeyFingerprint: peer.e2eeKeyFingerprint || "",
    });
  } catch (error) {
    console.error("Fetch E2EE key error:", error.message);
    return res.status(500).json({ message: "Server Error" });
  }
});

export default router;
