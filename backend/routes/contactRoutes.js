import express from "express";
import rateLimit from "express-rate-limit";
import { sendEmailAlert } from "../utils/emailService.js";

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === "test" && process.env.ENABLE_RATE_LIMIT_TEST !== "true",
  message: { message: "Too many messages from this IP. Please try again later." },
});

const TOPICS = new Set([
  "General enquiry",
  "Account or login issue",
  "Advocate verification",
  "Privacy or security",
  "Report a problem",
]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

router.post("/", contactLimiter, async (req, res) => {
  const { name, email, topic, message } = req.body || {};

  const trimmedName = typeof name === "string" ? name.trim() : "";
  const trimmedEmail = typeof email === "string" ? email.trim() : "";
  const trimmedMessage = typeof message === "string" ? message.trim() : "";

  if (trimmedName.length < 2 || trimmedName.length > 100) {
    return res.status(400).json({ message: "Please enter a name between 2 and 100 characters." });
  }
  if (!EMAIL_PATTERN.test(trimmedEmail) || trimmedEmail.length > 254) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }
  if (trimmedMessage.length < 10 || trimmedMessage.length > 3000) {
    return res.status(400).json({ message: "Please write a message between 10 and 3000 characters." });
  }
  if (topic !== undefined && !TOPICS.has(topic)) {
    return res.status(400).json({ message: "Please select a valid topic." });
  }

  const supportEmail = process.env.SUPPORT_EMAIL || process.env.EMAIL_USER;
  if (!supportEmail) {
    console.error("Contact form: no SUPPORT_EMAIL or EMAIL_USER configured");
    return res.status(503).json({ message: "Contact form is temporarily unavailable." });
  }

  const safeName = escapeHtml(trimmedName);
  const safeEmail = escapeHtml(trimmedEmail);
  const safeTopic = escapeHtml(topic || "General enquiry");
  const safeMessage = escapeHtml(trimmedMessage).replace(/\r?\n/g, "<br />");

  const html = `
    <h2>New contact message</h2>
    <p><strong>Name:</strong> ${safeName}</p>
    <p><strong>Email:</strong> ${safeEmail}</p>
    <p><strong>Topic:</strong> ${safeTopic}</p>
    <p><strong>Message:</strong></p>
    <p>${safeMessage}</p>
  `;

  const result = await sendEmailAlert({
    to: supportEmail,
    subject: `[LegalReach Contact] ${safeTopic} - ${safeName}`,
    html,
    text: `Name: ${trimmedName}\nEmail: ${trimmedEmail}\nTopic: ${topic || "General enquiry"}\n\n${trimmedMessage}`,
  });

  if (!result.success) {
    return res.status(502).json({ message: "We could not send your message. Please email us directly." });
  }

  return res.json({ message: "Message sent." });
});

export default router;
