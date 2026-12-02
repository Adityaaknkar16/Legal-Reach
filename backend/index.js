import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { Server } from "socket.io";
import authRoutes from "./routes/authRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import requestRoutes from "./routes/requestRoutes.js";
import callRoutes from "./routes/callRoutes.js";
import Message from "./models/Message.js";
import Call from "./models/Call.js";
import User from "./models/user.js";
import bcryptjs from "bcryptjs";
import newLawyerRoutes from "./routes/newLawyerRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import { socketAuthMiddleware } from "./middleware/socketAuthMiddleware.js";
import { encryptMessage, generateRoomKey } from "./utils/cryptoUtils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);

// Allow all localhost / 127.0.0.1 origins on any port for local dev flexibility
const checkOrigin = (origin, callback) => {
  if (!origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    return callback(null, true);
  }
  return callback(null, true); // Fallback allow in dev
};

const io = new Server(httpServer, {
  cors: {
    origin: checkOrigin,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

app.use(
  cors({
    origin: checkOrigin,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Serve static uploads
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/connect", requestRoutes);
app.use("/api/calls", callRoutes);
app.use("/api/new-lawyer", newLawyerRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/documents", documentRoutes);

// Global error handler (handles Multer errors, payload limits, etc.)
app.use((err, req, res, next) => {
  console.error("Global route error:", err);
  if (err.name === "MulterError") {
    return res
      .status(400)
      .json({ message: `File upload error: ${err.message}` });
  }
  res
    .status(err.status || 400)
    .json({ message: err.message || "An unexpected error occurred" });
});

// MongoDB connection with optimized settings for Atlas
const mongoDBOptions = {
  maxPoolSize: 10,
  minPoolSize: 2,
  maxIdleTimeMS: 30000,
  connectTimeoutMS: 10000,
  socketTimeoutMS: 30000,
  serverSelectionTimeoutMS: 5000,
  retryWrites: true,
  retryReads: true,
  compressors: ["snappy"],
};

mongoose
  .connect(process.env.MONGO_URI, mongoDBOptions)
  .then(async () => {
    console.log("MongoDB Connected");
    try {
      const adminEmail = process.env.ADMIN_EMAIL || "admin@legalreach.com";
      const existingAdmin = await User.findOne({ email: adminEmail });
      if (!existingAdmin) {
        const hashedPassword = await bcryptjs.hash(process.env.ADMIN_PASSWORD || "admin123", 10);
        await User.create({
          name: "System Admin",
          email: adminEmail,
          password: hashedPassword,
          role: "admin",
          isVerified: true,
          verificationStatus: "approved",
        });
        console.log(
          `Default Admin account created: ${adminEmail}`,
        );
      } else {
        // Ensure role is admin and verified
        if (existingAdmin.role !== "admin" || !existingAdmin.isVerified) {
          existingAdmin.role = "admin";
          existingAdmin.isVerified = true;
          existingAdmin.verificationStatus = "approved";
          await existingAdmin.save();
          console.log("Updated existing account to Admin role");
        }
      }
    } catch (seedErr) {
      console.error("Admin seeding notice:", seedErr.message);
    }
  })
  .catch((err) => {
    console.error("MongoDB Connection Failed:");
    console.error("  Error:", err.message);
    if (err.reason) {
      console.error("  Reason:", err.reason.type);
      console.error("  Servers found:", err.reason.servers.size);
    }
    console.error("\nTroubleshooting steps:");
    console.error("1. Check MongoDB Atlas IP Whitelist includes your IP");
    console.error("2. Verify credentials in MONGO_URI");
    console.error("3. Ensure the cluster is running and not paused");
  });

io.use(socketAuthMiddleware);

const onlineUsers = new Map();

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.userId}`);

  if (socket.userId) {
    if (!onlineUsers.has(socket.userId)) {
      onlineUsers.set(socket.userId, new Set());
    }
    onlineUsers.get(socket.userId).add(socket.id);
    io.emit("user_status", { userId: socket.userId, online: true });
  }

  socket.on("join_room", (userId) => {
    socket.join(userId);
    if (userId) {
      if (!onlineUsers.has(userId)) {
        onlineUsers.set(userId, new Set());
      }
      onlineUsers.get(userId).add(socket.id);
      io.emit("user_status", { userId, online: true });
      socket.emit("online_users", Array.from(onlineUsers.keys()));
    }
  });

  socket.on("typing_start", ({ senderId, receiverId }) => {
    if (receiverId) {
      io.to(receiverId).emit("typing_start", { senderId });
    }
  });

  socket.on("typing_stop", ({ senderId, receiverId }) => {
    if (receiverId) {
      io.to(receiverId).emit("typing_stop", { senderId });
    }
  });

  socket.on("mark_read", async ({ senderId, receiverId }) => {
    try {
      if (!senderId || !receiverId) return;
      await Message.updateMany(
        { sender: senderId, receiver: receiverId, status: { $ne: "read" } },
        { $set: { status: "read" } }
      );
      io.to(senderId).emit("messages_read", { readerId: receiverId, senderId });
    } catch (err) {
      console.error("Mark read error:", err.message);
    }
  });

  socket.on("send_message", async (data, ack) => {
    try {
      if (socket.userId !== data.sender) {
        if (typeof ack === "function") ack({ ok: false, message: "Unauthorized: sender mismatch" });
        socket.emit("error", { message: "Unauthorized: sender mismatch" });
        return;
      }

      const receiverOnline = onlineUsers.has(data.receiver) && onlineUsers.get(data.receiver).size > 0;
      const initialStatus = receiverOnline ? "delivered" : "sent";
      const conversationId = data.conversationId || [data.sender, data.receiver].sort().join("_");

      if (data.isE2EE) {
        const messageToSave = {
          conversationId,
          sender: data.sender,
          receiver: data.receiver,
          type: data.type || "text",
          message: data.message || "",
          audioUrl: data.audioUrl || null,
          duration: data.duration || 0,
          stats: Array.isArray(data.stats) ? data.stats : [],
          attachments: Array.isArray(data.attachments) ? data.attachments : [],
          appointmentData: data.appointmentData || undefined,
          fileUrl: data.fileUrl || null,
          fileType: data.fileType || null,
          fileName: data.fileName || null,
          status: initialStatus,
          isEncrypted: true,
          isE2EE: true,
          createdAt: data.createdAt || new Date(),
        };

        const savedDoc = await Message.create(messageToSave);
        const payload = {
          ...savedDoc.toObject(),
          senderId: data.sender,
          text: savedDoc.message,
          tempId: data.tempId
        };

        io.to(data.receiver).emit("receive_message", payload);
        if (typeof ack === "function") ack({ ok: true, message: payload });
        return;
      }

      // Fallback server-side encryption when client payload is not E2EE
      const roomKey = generateRoomKey(data.sender, data.receiver);
      const encryptedData = encryptMessage(data.message || "", roomKey);

      const messageToSave = {
        conversationId,
        sender: data.sender,
        receiver: data.receiver,
        type: data.type || "text",
        message: "[Encrypted]",
        audioUrl: data.audioUrl || null,
        duration: data.duration || 0,
        stats: Array.isArray(data.stats) ? data.stats : [],
        attachments: Array.isArray(data.attachments) ? data.attachments : [],
        appointmentData: data.appointmentData || undefined,
        fileUrl: data.fileUrl || null,
        fileType: data.fileType || null,
        fileName: data.fileName || null,
        status: initialStatus,
        encrypted: encryptedData.encrypted,
        iv: encryptedData.iv,
        authTag: encryptedData.authTag,
        isEncrypted: true,
        isE2EE: false,
        createdAt: data.createdAt || new Date(),
      };

      const savedDoc = await Message.create(messageToSave);
      const payload = {
        ...data,
        _id: savedDoc._id,
        conversationId,
        senderId: data.sender,
        status: initialStatus,
        encrypted: encryptedData.encrypted,
        iv: encryptedData.iv,
        authTag: encryptedData.authTag,
        isE2EE: false,
      };

      io.to(data.receiver).emit("receive_message", payload);
      if (typeof ack === "function") ack({ ok: true, message: payload });
    } catch (err) {
      console.log("Message save error:", err);
      if (typeof ack === "function") ack({ ok: false, message: "Failed to send message" });
      socket.emit("error", { message: "Failed to send message" });
    }
  });

  socket.on("notify_call", async (data) => {
    try {
      if (data.callerId && data.receiverId && data.roomId) {
        const existing = await Call.findOne({ roomId: data.roomId });
        if (!existing) {
          await Call.create({
            caller: data.callerId,
            receiver: data.receiverId,
            roomId: data.roomId,
            callType: data.callType || "video",
            status: "ongoing",
            startTime: new Date(),
          });
        }
      }
    } catch (err) {
      console.error("Auto call log error:", err);
    }
    io.to(data.receiverId).emit("incoming_call_notification", data);
  });

  socket.on("callUser", (data) => {
    io.to(data.userToCall).emit("callUser", {
      signal: data.signalData,
      from: data.from,
      name: data.name,
    });
  });

  socket.on("answerCall", (data) => {
    io.to(data.to).emit("callAccepted", data.signal);
  });

  socket.on("endCall", ({ to }) => {
    io.to(to).emit("callEnded");
  });

  socket.on("initiate_call", (data) => {
    io.to(data.receiverId).emit("incoming_call_offer", data);
  });

  socket.on("send_offer", (data) => {
    io.to(data.to).emit("receive_offer", {
      offer: data.offer,
      callId: data.callId,
    });
  });

  socket.on("send_answer", (data) => {
    io.to(data.to).emit("receive_answer", {
      answer: data.answer,
      callId: data.callId,
    });
  });

  socket.on("send_ice_candidate", (data) => {
    io.to(data.to).emit("receive_ice_candidate", {
      candidate: data.candidate,
      callId: data.callId,
    });
  });

  socket.on("accept_call_webrtc", (data) => {
    io.to(data.callerId).emit("call_accepted_webrtc", data);
  });

  socket.on("reject_call_webrtc", (data) => {
    io.to(data.callerId).emit("call_rejected_webrtc", data);
  });

  socket.on("end_call_webrtc", (data) => {
    io.to(data.to).emit("call_ended_webrtc", data);
  });

  socket.on("call_user", (data) => {
    io.to(data.to).emit("incoming_call", data);
  });

  socket.on("accept_call", (data) => {
    io.to(data.to).emit("call_accepted", data);
  });

  socket.on("reject_call", (data) => {
    io.to(data.to).emit("call_rejected", data);
  });

  socket.on("end_call", (data) => {
    io.to(data.to).emit("call_ended", data);
  });

  socket.on("disconnect", () => {
    console.log(`User disconnected: ${socket.userId}`);
    if (socket.userId && onlineUsers.has(socket.userId)) {
      const sockets = onlineUsers.get(socket.userId);
      sockets.delete(socket.id);
      if (sockets.size === 0) {
        onlineUsers.delete(socket.userId);
        io.emit("user_status", { userId: socket.userId, online: false, lastSeen: new Date().toISOString() });
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => console.log(`Server running on port ${PORT}`));
