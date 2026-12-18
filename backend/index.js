import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import http from "http";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import bcryptjs from "bcryptjs";
import { apiLimiter } from "./middleware/rateLimiters.js";
import authRoutes from "./routes/authRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import requestRoutes from "./routes/requestRoutes.js";
import callRoutes from "./routes/callRoutes.js";
import newLawyerRoutes from "./routes/newLawyerRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import assistantRoutes from "./routes/assistantRoutes.js";
import User from "./models/user.js";
import { getAllowedOrigins, isOriginAllowed } from "./utils/corsConfig.js";
import { socketAuthMiddleware } from "./middleware/socketAuthMiddleware.js";
import { registerPresence } from "./socket/presence.js";
import { registerChatHandlers } from "./socket/chat.js";
import { registerCallHandlers, handleCallDisconnect } from "./socket/call.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const corsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new Error("CORS policy: origin not allowed"));
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
};

export const app = express();
export const server = http.createServer(app);
export const io = new Server(server, {
  cors: {
    origin: (origin, callback) => corsOptions.origin(origin, callback),
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
  transports: ["websocket", "polling"],
  pingTimeout: 60000,
});

app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors(corsOptions));
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
app.use("/api", apiLimiter);

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    db: mongoose.connection.readyState === 1 ? "connected" : "connecting",
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/connect", requestRoutes);
app.use("/api/calls", callRoutes);
app.use("/api/new-lawyer", newLawyerRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/assistant", assistantRoutes);

app.use((err, req, res, next) => {
  console.error("Global route error:", err?.message || "Unexpected error");
  if (err.name === "MulterError") {
    return res.status(400).json({ message: `File upload error: ${err.message}` });
  }
  const statusCode = err?.status || 400;
  const safeMessage =
    process.env.NODE_ENV === "production" && statusCode >= 500
      ? "An unexpected error occurred"
      : err?.message || "An unexpected error occurred";
  res.status(statusCode).json({ message: safeMessage });
});

io.use(socketAuthMiddleware);

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.userId}`);
  registerPresence(io, socket, (userId) => handleCallDisconnect(io, userId));
  registerChatHandlers(io, socket);
  registerCallHandlers(io, socket);
});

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

if (process.env.NODE_ENV !== "test") {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    console.error("Fatal configuration error: MONGO_URI and JWT_SECRET must be set in environment variables");
    process.exit(1);
  }

  if (process.env.NODE_ENV === "production") {
    if (!process.env.DATA_ENCRYPTION_KEY) {
      console.warn("Notice: DATA_ENCRYPTION_KEY not set; falling back to JWT_SECRET for field encryption.");
    }
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
      console.warn("Notice: Cloudinary credentials incomplete; persistent cloud document storage requires all 3 keys.");
    }
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      console.warn("Notice: EMAIL_USER/EMAIL_PASS not configured; email notifications and OTP delivery are disabled.");
    }
    console.log(`CORS allowed origin count: ${getAllowedOrigins().length}`);
  }

  mongoose
    .connect(process.env.MONGO_URI, mongoDBOptions)
    .then(async () => {
      console.log("MongoDB Connected");
      try {
        const adminEmail = process.env.ADMIN_EMAIL?.trim();
        const adminPassword = process.env.ADMIN_PASSWORD;
        if (!adminEmail || !adminPassword) {
          console.log("Admin seeding skipped: set ADMIN_EMAIL and ADMIN_PASSWORD env vars to enable.");
        } else {
          const existingAdmin = await User.findOne({ email: adminEmail });
          if (!existingAdmin) {
            const hashedPassword = await bcryptjs.hash(adminPassword, 10);
            await User.create({
              name: "System Admin",
              email: adminEmail,
              password: hashedPassword,
              role: "admin",
              isVerified: true,
              verificationStatus: "approved",
            });
            console.log("Default Admin account configured from environment");
          } else if (existingAdmin.role !== "admin" || !existingAdmin.isVerified) {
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
      console.error("MongoDB Connection Failed:", err.message);
    });

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, "0.0.0.0", () => console.log(`Server running on port ${PORT}`));

  const gracefulShutdown = (signal) => {
    console.log(`Received ${signal}. Closing LegalReach backend gracefully...`);
    io.close(() => {
      server.close(async () => {
        try {
          await mongoose.connection.close();
        } catch (err) {
          console.error("Error closing MongoDB connection:", err.message);
        }
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
}
