import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadDir = path.join(__dirname, '../uploads');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  const allowedExts = /jpeg|jpg|png|pdf/i;
  const isExtValid = allowedExts.test(path.extname(file.originalname).toLowerCase());
  const isMimeValid = file.mimetype?.includes('image') || file.mimetype?.includes('pdf') || allowedExts.test(file.mimetype || '');

  if (isExtValid || isMimeValid) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, and PDF files are allowed'), false);
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: fileFilter
});

export default upload;

export const chatUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedExt = /jpeg|jpg|png|gif|webp|pdf|doc|docx|webm|mp3|wav|ogg|m4a|lrenc/i;
    const extValid = allowedExt.test(path.extname(file.originalname).toLowerCase());
    const mime = String(file.mimetype || '').toLowerCase();
    const mimeValid =
      mime.startsWith('image/') ||
      mime.startsWith('audio/') ||
      mime === 'video/webm' ||
      mime === 'application/octet-stream' ||
      mime === 'application/pdf' ||
      mime === 'application/msword' ||
      mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    if (extValid || mimeValid) {
      return cb(null, true);
    }
    return cb(new Error('Unsupported chat file type. Allowed: images, PDF, DOC/DOCX, audio, or encrypted blobs.'));
  }
});

export const vaultUpload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedExt = /jpeg|jpg|png|pdf|doc|docx/i;
    const extValid = allowedExt.test(path.extname(file.originalname).toLowerCase());
    const mime = String(file.mimetype || '').toLowerCase();
    const mimeValid =
      mime.startsWith('image/') ||
      mime === 'application/pdf' ||
      mime === 'application/msword' ||
      mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    if (extValid || mimeValid) {
      return cb(null, true);
    }
    return cb(new Error('Unsupported vault file type. Allowed: JPEG, PNG, PDF, DOC, DOCX.'));
  }
});