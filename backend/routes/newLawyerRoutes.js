import "dotenv/config";
import express from "express";
import NewLawyer from "../models/NewLawyer.js";
import User from "../models/user.js";
import jwt from "jsonwebtoken";
import bcryptjs from "bcryptjs";
import { authLimiter } from "../middleware/rateLimiters.js";
import upload from "../middleware/upload.js";
import cloudinary from "../config/cloudinary.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createMailTransporter, hasEmailConfig, maskEmail } from "../utils/emailService.js";
import { applyOriginCors } from "../utils/corsConfig.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_CLOUDINARY_HOSTS = new Set(["res.cloudinary.com", "api.cloudinary.com"]);

const isAllowedCloudinaryUrl = (rawUrl) => {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && ALLOWED_CLOUDINARY_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
};

const getSafePublicId = (raw) => {
  if (!raw || typeof raw !== "string") return "";
  const cleaned = raw.replace(/\\/g, "/").replace(/\.\.+/g, "").replace(/^\/+/, "");
  return /^[a-zA-Z0-9/_-]+$/.test(cleaned) ? cleaned : "";
};

const maskGovtId = (val, visibleTail = 4) => {
  if (!val) return "";
  const str = String(val).trim();
  if (str.length <= visibleTail) return "*".repeat(str.length);
  return `${"*".repeat(str.length - visibleTail)}${str.slice(-visibleTail)}`;
};

const verifyAdminOrDocToken = async (req, res, next) => {
  try {
    if (!process.env.JWT_SECRET) {
      return res.status(500).send("Server configuration error");
    }
    const authHeader = req.headers.authorization;
    const headerToken =
      authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
    const docToken = typeof req.query.docToken === "string" ? req.query.docToken : null;
    const token = headerToken || docToken;

    if (!token || token === "null" || token === "undefined") {
      return res.status(401).send("Authentication required to view verification documents");
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!headerToken && decoded.scope !== "doc-proxy") {
      return res.status(403).send("Invalid document access scope");
    }

    const user = await User.findById(decoded.id).select("role");
    if (!user || user.role !== "admin") {
      return res.status(403).send("Access denied. Admin rights required.");
    }
    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).send("Invalid or expired document access token");
  }
};

const router = express.Router();

const sendEmail = async (to, subject, text) => {
  if (!hasEmailConfig()) {
    console.warn(`Email skipped (${maskEmail(to)}): EMAIL_USER/EMAIL_PASS not configured`);
    return;
  }
  try {
    const transporter = createMailTransporter();
    await transporter.sendMail({
      from: `LegalReach <${process.env.EMAIL_USER}>`,
      to,
      subject,
      text,
    });
    console.log("Email notification sent:", maskEmail(to));
  } catch (error) {
    console.error("Error sending email:", error.message);
  }
};

const verifyAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res
        .status(401)
        .json({ message: "No token provided or invalid format" });
    }
    const token = authHeader.split(" ")[1];
    if (!token || token === "null" || token === "undefined") {
      return res.status(401).json({ message: "No token provided" });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select(
      "-password -otp -otpExpires -otpAttempts -otpLastSentAt -aadhaarNumber -panNumber -__v",
    );
    if (!user || user.role !== "admin") {
      return res
        .status(403)
        .json({ message: "Access denied. Admin rights required." });
    }
    req.user = user;
    next();
  } catch (error) {
    console.error("Admin verification failed:", error.name, error.message);
    if (error.name === "TokenExpiredError") {
      return res
        .status(401)
        .json({ message: "Session expired. Please log in again." });
    }
    res.status(401).json({ message: "Invalid authentication token" });
  }
};

// Register new lawyer - UPDATED FOR CLOUDINARY
router.post(
  "/register",
  authLimiter,
  (req, res, next) => {
    upload.fields([
      { name: "sanad", maxCount: 1 },
      { name: "cop", maxCount: 1 },
      { name: "governmentId", maxCount: 1 },
    ])(req, res, (err) => {
      if (err) {
        console.error("Multer upload error:", err);
        return res
          .status(400)
          .json({ message: err.message || "File upload error" });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const {
        name,
        email,
        password,
        specialization,
        city,
        phone,
        experience,
        bio,
        barCouncilRegNumber,
        stateBarCouncil,
        yearOfEnrollment,
        officeAddress,
        aadhaarNumber,
        panNumber,
      } = req.body;

      const cleanupTempFiles = () => {
        if (req.files) {
          Object.values(req.files).forEach((fileArray) => {
            fileArray.forEach((file) => {
              if (file?.path && fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
              }
            });
          });
        }
      };

      if (
        !name ||
        !email ||
        !password ||
        !phone ||
        !barCouncilRegNumber ||
        !stateBarCouncil ||
        !yearOfEnrollment ||
        !specialization ||
        !officeAddress
      ) {
        cleanupTempFiles();
        return res.status(400).json({
          message: "Please fill in all mandatory fields marked with *",
        });
      }

      const normalizedEmail = email.toLowerCase().trim();

      const existingLawyer = await NewLawyer.findOne({
        email: normalizedEmail,
      });
      if (existingLawyer) {
        cleanupTempFiles();
        return res.status(400).json({
          message:
            "An application with this email has already been submitted and is under review.",
        });
      }

      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        cleanupTempFiles();
        return res.status(400).json({
          message:
            "An account with this email is already registered in the system.",
        });
      }

      // Check if all required documents are uploaded
      if (
        !req.files ||
        !req.files.sanad ||
        !req.files.cop ||
        !req.files.governmentId
      ) {
        cleanupTempFiles();
        return res.status(400).json({
          message:
            "All three documents (Sanad, COP, Government ID) are required.",
        });
      }

      const hashedPassword = await bcryptjs.hash(password, 10);

      // Helper for uploading a file to Cloudinary with local storage fallback
      const uploadDocument = async (fileObj, docType) => {
        const filePath = fileObj.path;
        const ext = path
          .extname(fileObj.originalname)
          .replace(".", "")
          .toLowerCase();
        const isPdf = ext === "pdf" || fileObj.mimetype?.includes("pdf");

        try {
          const uploadRes = await cloudinary.uploader.upload(filePath, {
            folder: "legalreach/verification_documents",
            resource_type: "auto",
            access_mode: "public",
            use_filename: true,
            unique_filename: true,
          });

          // Safely delete temp file
          try {
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          } catch (e) {}

          return {
            documentType: docType,
            documentUrl: uploadRes.secure_url,
            publicId: uploadRes.public_id,
            format: uploadRes.format || (isPdf ? "pdf" : ext),
            pages: uploadRes.pages || 1,
          };
        } catch (cloudErr) {
          console.warn(
            `Cloudinary upload failed for ${docType}, falling back to local storage:`,
            cloudErr.message,
          );
          const filename = path.basename(filePath);
          const backendBase = (
            process.env.BACKEND_URL ||
            process.env.RENDER_EXTERNAL_URL ||
            "http://localhost:3000"
          ).replace(/\/+$/, "");
          return {
            documentType: docType,
            documentUrl: `${backendBase}/uploads/${filename}`,
            publicId: "",
            format: isPdf ? "pdf" : ext,
            pages: 1,
          };
        }
      };

      const verificationDocuments = [];

      const govType = aadhaarNumber
        ? "aadhaar"
        : panNumber
          ? "pan"
          : "governmentId";

      const [sanadDoc, copDoc, govDoc] = await Promise.all([
        uploadDocument(req.files.sanad[0], "sanad"),
        uploadDocument(req.files.cop[0], "cop"),
        uploadDocument(req.files.governmentId[0], govType),
      ]);

      verificationDocuments.push(sanadDoc, copDoc, govDoc);

      const newLawyer = new NewLawyer({
        name: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        specialization,
        city: city ? city.trim() : "",
        phone: phone.trim(),
        experience: experience ? experience.trim() : "",
        bio: bio ? bio.trim() : "",
        verificationDocuments,
        barCouncilRegNumber: barCouncilRegNumber.trim(),
        stateBarCouncil,
        yearOfEnrollment: yearOfEnrollment.trim(),
        officeAddress: officeAddress.trim(),
        aadhaarNumber: aadhaarNumber ? aadhaarNumber.trim() : "",
        panNumber: panNumber ? panNumber.trim() : "",
        status: "pending",
      });

      await newLawyer.save();

      // Send confirmation email
      await sendEmail(
        normalizedEmail,
        "Application Received - LegalReach",
        `Dear ${name},\n\nYour lawyer registration application has been received.\n\nYou will be notified via email once your application is reviewed and approved.\n\nThank you,\nLegalReach Team`,
      );

      res.status(201).json({
        message:
          "Application submitted successfully. You will be notified once approved.",
      });
    } catch (error) {
      console.error("Registration error:", error);

      // Clean up files on error
      if (req.files) {
        Object.values(req.files).forEach((fileArray) => {
          fileArray.forEach((file) => {
            if (file?.path && fs.existsSync(file.path)) {
              fs.unlinkSync(file.path);
            }
          });
        });
      }

      if (error.code === 11000) {
        return res.status(400).json({
          message:
            "An application with this email or registration details already exists.",
        });
      }

      res.status(500).json({ message: error.message || "Server Error" });
    }
  },
);

// Get pending applications
router.get("/pending", verifyAdmin, async (req, res) => {
  try {
    const pendingLawyers = await NewLawyer.find({ status: "pending" }).select(
      "-password -__v",
    );
    res.json(pendingLawyers);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
});

// Get all applications (mask KYC Aadhaar/PAN numbers on already-processed records)
router.get("/all", verifyAdmin, async (req, res) => {
  try {
    const allLawyers = await NewLawyer.find().select("-password -__v");
    const safeList = allLawyers.map((doc) => {
      const obj = doc.toJSON();
      if (obj.status !== "pending") {
        obj.aadhaarNumber = maskGovtId(obj.aadhaarNumber, 4);
        obj.panNumber = maskGovtId(obj.panNumber, 3);
      }
      return obj;
    });
    res.json(safeList);
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
});

// Issue short-lived admin-only document preview token (never exposes main session JWT in URLs)
router.get("/doc-token", verifyAdmin, (req, res) => {
  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ message: "Server configuration error" });
  }
  const docToken = jwt.sign(
    { id: req.user._id, role: "admin", scope: "doc-proxy" },
    process.env.JWT_SECRET,
    { expiresIn: "15m" },
  );
  return res.json({ docToken });
});

// Stream document proxy to bypass iframe cross-origin and PDF plugin restrictions (Admin only)
router.get("/document-proxy", verifyAdminOrDocToken, async (req, res) => {
  try {
    const { url, publicId: rawPublicId, page } = req.query;
    let publicId = getSafePublicId(rawPublicId);
    if (!url && !publicId)
      return res.status(400).send("Document URL or publicId is required");

    // 1. If local uploads file (restrict strictly to backend/uploads directory)
    if (url && url.includes("/uploads/")) {
      const uploadsRoot = path.resolve(__dirname, "../uploads");
      const filename = path.basename(url.split("/uploads/")[1].split("?")[0]);
      const filePath = path.resolve(uploadsRoot, filename);
      if (filePath.startsWith(uploadsRoot + path.sep) && fs.existsSync(filePath)) {
        const ext = path.extname(filename).toLowerCase();
        const contentType =
          ext === ".pdf"
            ? "application/pdf"
            : ext.includes("png")
              ? "image/png"
              : "image/jpeg";
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
        applyOriginCors(req, res);
        res.removeHeader("X-Frame-Options");
        return res.sendFile(filePath);
      }
      return res.status(404).send("Document not found");
    }

    // 2. Validate Cloudinary source strictly before attaching Basic Auth secrets
    if (url && !isAllowedCloudinaryUrl(url)) {
      return res.status(400).send("Invalid document source");
    }

    if (!publicId && url && isAllowedCloudinaryUrl(url)) {
      const match = url.match(
        /\/upload\/(?:[^\/]+\/)?(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/,
      );
      if (match) {
        publicId = getSafePublicId(decodeURIComponent(match[1]));
      }
    }

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    const safePage = page ? Math.max(1, parseInt(page, 10) || 1) : null;

    let fetchUrl = url;
    if ((safePage || !fetchUrl) && publicId && cloudName) {
      fetchUrl = safePage
        ? `https://res.cloudinary.com/${cloudName}/image/upload/pg_${safePage},f_jpg,q_auto/${publicId}.jpg`
        : `https://res.cloudinary.com/${cloudName}/image/upload/${publicId}.pdf`;
    }

    if (!fetchUrl || !isAllowedCloudinaryUrl(fetchUrl)) {
      return res.status(400).send("Invalid Cloudinary document target");
    }

    // Attach Cloudinary Basic Auth ONLY for verified Cloudinary URLs
    const authHeaders = {};
    if (apiKey && apiSecret) {
      authHeaders["Authorization"] =
        "Basic " + Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");
    }

    // 3. Attempt direct fetch
    let response = await fetch(fetchUrl, { headers: authHeaders });

    // 4. If direct PDF fetch was rejected (e.g. Cloudinary PDF delivery restriction 401/404)
    if (!response.ok && publicId && cloudName) {
      console.warn(
        `Direct PDF fetch returned ${response.status}. Falling back to high-res JPG rendering.`,
      );
      const jpgUrl = `https://res.cloudinary.com/${cloudName}/image/upload/pg_${safePage || 1},f_jpg,q_auto/${publicId}.jpg`;
      if (isAllowedCloudinaryUrl(jpgUrl)) {
        const retryRes = await fetch(jpgUrl, { headers: authHeaders });
        if (retryRes.ok) {
          response = retryRes;
        }
      }
    }

    // 5. If still not ok and we have a signed private download URL available
    if (!response.ok && publicId && apiKey) {
      try {
        const signedUrl = cloudinary.utils.private_download_url(
          publicId,
          "pdf",
          {
            resource_type: "image",
            type: "upload",
            expires_at: Math.floor(Date.now() / 1000) + 7200,
          },
        );
        if (isAllowedCloudinaryUrl(signedUrl)) {
          const signedRes = await fetch(signedUrl);
          if (signedRes.ok) response = signedRes;
        }
      } catch (e) {}
    }

    if (!response.ok) {
      console.error(`Document fetch failed with status ${response.status}`);
      return res
        .status(response.status)
        .send(`Failed to fetch document (${response.status})`);
    }

    const contentType =
      response.headers.get("content-type") || "application/pdf";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", 'inline; filename="document.pdf"');
    res.removeHeader("X-Frame-Options");
    applyOriginCors(req, res);

    const arrayBuffer = await response.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error("Document proxy error:", err.message);
    res.status(500).send("Error streaming document");
  }
});

// APPROVE LAWYER
router.put("/approve/:id", verifyAdmin, async (req, res) => {
  try {
    const newLawyer = await NewLawyer.findById(req.params.id);
    if (!newLawyer) {
      return res.status(404).json({ message: "Lawyer not found" });
    }

    const existingUser = await User.findOne({ email: newLawyer.email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists in system" });
    }

    const user = new User({
      name: newLawyer.name,
      email: newLawyer.email,
      password: newLawyer.password,
      role: "lawyer",
      specialization: newLawyer.specialization,
      city: newLawyer.city,
      phone: newLawyer.phone,
      experience: newLawyer.experience,
      bio: newLawyer.bio,
      barCouncilRegNumber: newLawyer.barCouncilRegNumber,
      stateBarCouncil: newLawyer.stateBarCouncil,
      yearOfEnrollment: newLawyer.yearOfEnrollment,
      officeAddress: newLawyer.officeAddress,
      aadhaarNumber: newLawyer.aadhaarNumber,
      panNumber: newLawyer.panNumber,
      isVerified: true,
      verificationStatus: "approved",
    });

    await user.save({ validateBeforeSave: true });

    console.log("Lawyer approved:", {
      lawyerId: user._id.toString(),
      isVerified: user.isVerified,
    });

    const clientBase = (process.env.CLIENT_URL || "http://localhost:5173")
      .split(",")[0]
      .trim()
      .replace(/\/+$/, "");

    await sendEmail(
      newLawyer.email,
      "Application Approved - LegalReach",
      `Dear ${newLawyer.name},\n\nCongratulations! Your lawyer application has been approved.\n\nYou can now login to LegalReach:\nEmail: ${newLawyer.email}\n\nLogin here: ${clientBase}/login\n\nWelcome aboard!\n\nBest regards,\nLegalReach Team`,
    );

    newLawyer.status = "approved";
    await newLawyer.save();

    res.json({
      message: "Lawyer approved and added to system",
      user: {
        email: user.email,
        name: user.name,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error("Approval error:", error.message);
    res.status(500).json({ message: "Server Error" });
  }
});

// Reject application
router.put("/reject/:id", verifyAdmin, async (req, res) => {
  try {
    const { rejectionReason } = req.body;
    const newLawyer = await NewLawyer.findByIdAndUpdate(
      req.params.id,
      {
        status: "rejected",
        rejectionReason:
          rejectionReason || "Application did not meet requirements",
      },
      { new: true },
    );

    if (!newLawyer) {
      return res.status(404).json({ message: "Lawyer not found" });
    }

    await sendEmail(
      newLawyer.email,
      "Application Update - LegalReach",
      `Dear ${newLawyer.name},\n\nThank you for your interest in LegalReach.\n\nUnfortunately, we are unable to approve your application at this time.\n\nReason: ${newLawyer.rejectionReason}\n\nYou may reapply after addressing these concerns.\n\nBest regards,\nLegalReach Team`,
    );

    res.json({ message: "Lawyer application rejected" });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
});

// Delete application - WITH CLOUDINARY CLEANUP
router.delete("/:id", verifyAdmin, async (req, res) => {
  try {
    const lawyer = await NewLawyer.findById(req.params.id);

    if (lawyer && lawyer.verificationDocuments) {
      for (const doc of lawyer.verificationDocuments) {
        if (doc.publicId) {
          try {
            await cloudinary.uploader.destroy(doc.publicId);
            console.log("Deleted from Cloudinary:", doc.publicId);
          } catch (error) {
            console.error("Error deleting from Cloudinary:", error);
          }
        }
      }
    }

    await NewLawyer.findByIdAndDelete(req.params.id);
    res.json({ message: "Lawyer application deleted" });
  } catch (error) {
    res.status(500).json({ message: "Server Error" });
  }
});

export default router;
