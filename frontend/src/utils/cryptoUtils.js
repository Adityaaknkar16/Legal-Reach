import CryptoJS from 'crypto-js';

const E2EE_PREFIX = 'E2EE:v1:';
const E2EE_CLIENT_SECRET = (import.meta.env.VITE_E2EE_SECRET || '').trim();

export const generateRoomKey = (userId1, userId2) => {
  if (!userId1 || !userId2) return '';
  const sortedIds = [String(userId1), String(userId2)].sort();
  const combined = sortedIds.join('_');
  return E2EE_CLIENT_SECRET
    ? CryptoJS.HmacSHA256(combined, E2EE_CLIENT_SECRET).toString()
    : CryptoJS.SHA256(combined).toString();
};

export const encryptMessage = (message, roomKey) => {
  if (!message || !roomKey) return message;
  if (typeof message === 'string' && message.startsWith(E2EE_PREFIX)) return message;
  const encrypted = CryptoJS.AES.encrypt(String(message), roomKey).toString();
  return `${E2EE_PREFIX}${encrypted}`;
};

export const decryptMessage = (cipherOrPlain, roomKey) => {
  if (!cipherOrPlain) return '';
  const str = String(cipherOrPlain);
  if (!str.startsWith(E2EE_PREFIX)) {
    return str;
  }
  if (!roomKey) return '[Encrypted message]';

  try {
    const ciphertext = str.slice(E2EE_PREFIX.length);
    const decrypted = CryptoJS.AES.decrypt(ciphertext, roomKey);
    const utf8 = decrypted.toString(CryptoJS.enc.Utf8);
    return utf8 || '[Unable to decrypt message]';
  } catch (error) {
    console.error('Decryption error:', error);
    return '[Unable to decrypt message]';
  }
};
