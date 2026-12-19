import crypto from 'crypto';
import ChatEnvironment from '../models/ChatEnvironment.js';
import { encryptField, decryptField } from './cryptoUtils.js';
import { getConversationId } from '../socket/authz.js';

export const CHAT_ENC_V2_PREFIX = 'ENC:v2:';
const WRAP_PREFIX = 'ENC:chatwrap:';
const IV_LENGTH = 12;

const getRootKeyBytes = () => {
  const secret = process.env.DATA_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('DATA_ENCRYPTION_KEY or JWT_SECRET environment variable must be configured');
  }
  return crypto.createHash('sha256').update(secret).digest();
};

const deriveConversationWrapKey = (conversationId) =>
  Buffer.from(
    crypto.hkdfSync(
      'sha256',
      getRootKeyBytes(),
      Buffer.from(String(conversationId), 'utf8'),
      Buffer.from('LegalReach-ChatEnv-Wrap-v1', 'utf8'),
      32
    )
  );

export const computeEnvFingerprint = (conversationId, roomSaltHex, keyVersion = 1) => {
  const hash = crypto
    .createHash('sha256')
    .update(`${conversationId}:${roomSaltHex}:v${keyVersion}`)
    .digest('hex')
    .slice(0, 8)
    .toUpperCase();
  return `ENV-${hash}`;
};

export const wrapChatSecret = (conversationId, roomSecretHex) => {
  const wrapKey = deriveConversationWrapKey(conversationId);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', wrapKey, iv);
  cipher.setAAD(Buffer.from(`wrap:${conversationId}`, 'utf8'));
  let enc = cipher.update(String(roomSecretHex), 'utf8', 'hex');
  enc += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return `${WRAP_PREFIX}${iv.toString('hex')}:${tag}:${enc}`;
};

export const unwrapChatSecret = (conversationId, wrapped) => {
  if (!wrapped || typeof wrapped !== 'string' || !wrapped.startsWith(WRAP_PREFIX)) {
    return null;
  }
  try {
    const parts = wrapped.slice(WRAP_PREFIX.length).split(':');
    if (parts.length !== 3) return null;
    const [ivHex, tagHex, cipherHex] = parts;
    const wrapKey = deriveConversationWrapKey(conversationId);
    const decipher = crypto.createDecipheriv('aes-256-gcm', wrapKey, Buffer.from(ivHex, 'hex'));
    decipher.setAAD(Buffer.from(`wrap:${conversationId}`, 'utf8'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    let plain = decipher.update(cipherHex, 'hex', 'utf8');
    plain += decipher.final('utf8');
    return plain;
  } catch (err) {
    console.error('Chat secret unwrap error:', err?.message || 'unwrap failed');
    return null;
  }
};

export const derivePerChatStorageKey = (conversationId, roomSaltHex, roomSecretHex, keyVersion = 1) =>
  Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(String(roomSecretHex), 'hex'),
      Buffer.from(String(roomSaltHex), 'hex'),
      Buffer.from(`LegalReach-ChatStorage-v2:${conversationId}:v${keyVersion}`, 'utf8'),
      32
    )
  );

const buildKeyLookupForEnv = (chatEnvDoc) => {
  const byVersion = new Map();
  if (!chatEnvDoc?.conversationId) return byVersion;
  const convId = chatEnvDoc.conversationId;

  const addVersion = (version, roomSaltHex, wrappedSecret, envFingerprint) => {
    const secretHex = unwrapChatSecret(convId, wrappedSecret);
    if (!roomSaltHex || !secretHex) return;
    byVersion.set(Number(version), {
      keyVersion: Number(version),
      envFingerprint: envFingerprint || '',
      fp8: String(envFingerprint || '').replace(/^ENV-/, ''),
      roomSalt: roomSaltHex,
      roomSecret: secretHex,
      storageKey: derivePerChatStorageKey(convId, roomSaltHex, secretHex, version)
    });
  };

  addVersion(
    chatEnvDoc.keyVersion || 1,
    chatEnvDoc.roomSalt,
    chatEnvDoc.wrappedSecret,
    chatEnvDoc.envFingerprint
  );

  if (Array.isArray(chatEnvDoc.keyHistory)) {
    chatEnvDoc.keyHistory.forEach((entry) => {
      addVersion(entry.keyVersion, entry.roomSalt, entry.wrappedSecret, entry.envFingerprint);
    });
  }

  return byVersion;
};

export const encryptStringWithChatEnv = (value, activeKeyEntry, conversationId, fieldTag = 'msg') => {
  if (value === null || value === undefined || value === '') return value;
  const str = String(value);
  if (str.startsWith(CHAT_ENC_V2_PREFIX)) return str;
  if (!activeKeyEntry?.storageKey) {
    return encryptField(str);
  }

  const iv = crypto.randomBytes(IV_LENGTH);
  const aad = `${conversationId}:v${activeKeyEntry.keyVersion}:${fieldTag}`;
  const cipher = crypto.createCipheriv('aes-256-gcm', activeKeyEntry.storageKey, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  let enc = cipher.update(str, 'utf8', 'hex');
  enc += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return `${CHAT_ENC_V2_PREFIX}${activeKeyEntry.keyVersion}:${iv.toString('hex')}:${tag}:${enc}`;
};

export const decryptStringWithChatEnv = (value, keyLookup, conversationId, fieldTag = 'msg') => {
  if (value === null || value === undefined || value === '') return value;
  const str = String(value);
  if (!str.startsWith(CHAT_ENC_V2_PREFIX)) {
    return decryptField(str);
  }

  try {
    const parts = str.slice(CHAT_ENC_V2_PREFIX.length).split(':');
    if (parts.length !== 4) return str;
    const [versionStr, ivHex, tagHex, cipherHex] = parts;
    const version = Number(versionStr);
    const keyEntry = keyLookup?.get(version);
    if (!keyEntry?.storageKey) return str;

    const aad = `${conversationId}:v${version}:${fieldTag}`;
    const decipher = crypto.createDecipheriv('aes-256-gcm', keyEntry.storageKey, Buffer.from(ivHex, 'hex'));
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    let plain = decipher.update(cipherHex, 'hex', 'utf8');
    plain += decipher.final('utf8');
    return plain;
  } catch (err) {
    console.error('Per-chat storage decryption error:', err?.message || 'decrypt failed');
    return str;
  }
};

export const getOrCreateChatEnvironment = async (userA, userB) => {
  const conversationId = getConversationId(userA, userB);
  const existing = await ChatEnvironment.findOne({ conversationId });
  if (existing) return existing;

  const roomSalt = crypto.randomBytes(32).toString('hex');
  const roomSecret = crypto.randomBytes(32).toString('hex');
  const keyVersion = 1;
  const envFingerprint = computeEnvFingerprint(conversationId, roomSalt, keyVersion);
  const wrappedSecret = wrapChatSecret(conversationId, roomSecret);
  const participants = [String(userA), String(userB)].sort();

  try {
    return await ChatEnvironment.create({
      conversationId,
      participants,
      keyVersion,
      envFingerprint,
      roomSalt,
      wrappedSecret,
      keyHistory: [],
      messageCount: 0,
      lastActivityAt: new Date()
    });
  } catch (err) {
    if (err?.code === 11000) {
      return ChatEnvironment.findOne({ conversationId });
    }
    throw err;
  }
};

export const rotateChatEnvironment = async (userA, userB) => {
  const envDoc = await getOrCreateChatEnvironment(userA, userB);
  const conversationId = envDoc.conversationId;

  const nextVersion = (envDoc.keyVersion || 1) + 1;
  const nextSalt = crypto.randomBytes(32).toString('hex');
  const nextSecret = crypto.randomBytes(32).toString('hex');
  const nextFingerprint = computeEnvFingerprint(conversationId, nextSalt, nextVersion);
  const nextWrapped = wrapChatSecret(conversationId, nextSecret);

  const prevHistory = Array.isArray(envDoc.keyHistory) ? envDoc.keyHistory.slice(-14) : [];
  prevHistory.push({
    keyVersion: envDoc.keyVersion || 1,
    envFingerprint: envDoc.envFingerprint,
    roomSalt: envDoc.roomSalt,
    wrappedSecret: envDoc.wrappedSecret,
    rotatedAt: new Date()
  });

  envDoc.keyHistory = prevHistory;
  envDoc.keyVersion = nextVersion;
  envDoc.envFingerprint = nextFingerprint;
  envDoc.roomSalt = nextSalt;
  envDoc.wrappedSecret = nextWrapped;
  envDoc.lastActivityAt = new Date();
  await envDoc.save();

  return envDoc;
};

export const serializeClientChatEnvironment = (envDoc) => {
  if (!envDoc) return null;
  const lookup = buildKeyLookupForEnv(envDoc);
  const current = lookup.get(Number(envDoc.keyVersion || 1));
  if (!current) return null;

  const previousKeys = [];
  lookup.forEach((entry) => {
    if (entry.keyVersion !== current.keyVersion) {
      previousKeys.push({
        keyVersion: entry.keyVersion,
        envFingerprint: entry.envFingerprint,
        roomSalt: entry.roomSalt,
        roomSecret: entry.roomSecret
      });
    }
  });

  return {
    conversationId: envDoc.conversationId,
    keyVersion: current.keyVersion,
    envFingerprint: envDoc.envFingerprint,
    roomSalt: current.roomSalt,
    roomSecret: current.roomSecret,
    messageCount: envDoc.messageCount || 0,
    previousKeys
  };
};

export const encryptMessagePayloadWithChatEnv = (msgData, envDoc) => {
  if (!envDoc) return msgData;
  const lookup = buildKeyLookupForEnv(envDoc);
  const activeKey = lookup.get(Number(envDoc.keyVersion || 1));
  if (!activeKey) return msgData;

  const convId = envDoc.conversationId;
  const attachments = Array.isArray(msgData.attachments)
    ? msgData.attachments.map((att) => ({
        ...att,
        url: encryptStringWithChatEnv(att.url, activeKey, convId, 'att_url'),
        name: encryptStringWithChatEnv(att.name, activeKey, convId, 'att_name')
      }))
    : [];

  return {
    ...msgData,
    envVersion: activeKey.keyVersion,
    message: encryptStringWithChatEnv(msgData.message, activeKey, convId, 'message'),
    audioUrl: msgData.audioUrl
      ? encryptStringWithChatEnv(msgData.audioUrl, activeKey, convId, 'audio_url')
      : null,
    fileUrl: msgData.fileUrl
      ? encryptStringWithChatEnv(msgData.fileUrl, activeKey, convId, 'file_url')
      : null,
    fileName: msgData.fileName
      ? encryptStringWithChatEnv(msgData.fileName, activeKey, convId, 'file_name')
      : null,
    attachments
  };
};

export const decryptMessageObjectWithChatEnv = (msgObj, envDoc) => {
  if (!msgObj || !envDoc) return msgObj;
  const lookup = buildKeyLookupForEnv(envDoc);
  const convId = msgObj.conversationId || envDoc.conversationId;

  const attachments = Array.isArray(msgObj.attachments)
    ? msgObj.attachments.map((att) => ({
        ...att,
        url: decryptStringWithChatEnv(att.url, lookup, convId, 'att_url'),
        name: decryptStringWithChatEnv(att.name, lookup, convId, 'att_name')
      }))
    : [];

  return {
    ...msgObj,
    message: decryptStringWithChatEnv(msgObj.message, lookup, convId, 'message'),
    audioUrl: msgObj.audioUrl
      ? decryptStringWithChatEnv(msgObj.audioUrl, lookup, convId, 'audio_url')
      : msgObj.audioUrl,
    fileUrl: msgObj.fileUrl
      ? decryptStringWithChatEnv(msgObj.fileUrl, lookup, convId, 'file_url')
      : msgObj.fileUrl,
    fileName: msgObj.fileName
      ? decryptStringWithChatEnv(msgObj.fileName, lookup, convId, 'file_name')
      : msgObj.fileName,
    attachments
  };
};
