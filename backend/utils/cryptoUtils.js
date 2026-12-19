import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const ENC_PREFIX = 'ENC:v1:';
const ENC_V2_PREFIX = 'ENC:v2:';

const getDataEncryptionKey = () => {
  const secret = process.env.DATA_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('DATA_ENCRYPTION_KEY or JWT_SECRET environment variable must be configured');
  }
  return crypto.createHash('sha256').update(secret).digest();
};

export const encryptField = (value) => {
  if (value === null || value === undefined || value === '') return value;
  const str = String(value);
  if (str.startsWith(ENC_PREFIX) || str.startsWith(ENC_V2_PREFIX)) return str;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, getDataEncryptionKey(), iv);
  let encrypted = cipher.update(str, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return `${ENC_PREFIX}${iv.toString('hex')}:${authTag}:${encrypted}`;
};

export const decryptField = (value) => {
  if (value === null || value === undefined || value === '') return value;
  const str = String(value);
  if (!str.startsWith(ENC_PREFIX)) return value;

  try {
    const parts = str.slice(ENC_PREFIX.length).split(':');
    if (parts.length !== 3) return value;
    const [ivHex, authTagHex, encryptedHex] = parts;

    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      getDataEncryptionKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (error) {
    console.error('Field decryption error:', error.message);
    return value;
  }
};

export const generateRoomKey = (userId1, userId2) => {
  const sortedIds = [userId1, userId2].sort();
  const combined = sortedIds.join('_');
  return crypto.createHash('sha256').update(combined).digest();
};

export const encryptMessage = (message, roomKey) => {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, roomKey, iv);

  let encrypted = cipher.update(message, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return {
    encrypted: encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex')
  };
};

export const decryptMessage = (encryptedData, roomKey) => {
  try {
    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      roomKey,
      Buffer.from(encryptedData.iv, 'hex')
    );

    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));

    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error?.message || 'Decryption failed');
    return null;
  }
};
