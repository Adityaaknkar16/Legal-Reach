import CryptoJS from 'crypto-js';
import axios from 'axios';
import { API_URL } from '../config/env';

const E2EE_V1_PREFIX = 'E2EE:v1:';
const E2EE_V2_PREFIX = 'E2EE:v2:';
const E2EE_V3_PREFIX = 'E2EE:v3:';
const FILE_MAGIC = [0x4c, 0x52, 0x45, 0x32]; // "LRE2"
const LEGACY_SECRET = (import.meta.env.VITE_E2EE_SECRET || '').trim();

const IDB_NAME = 'LegalReachE2EE';
const IDB_STORE = 'identityKeys';
const CHAT_ENV_STORE = 'chatEnvironments';

const memoryIdentityStore = new Map();
const peerKeyCache = new Map();
const sharedChatKeyCache = new Map();
const chatEnvCache = new Map();
const chatEnvKeyCache = new Map();
const chatEnvPromises = new Map();
const decryptedBlobCache = new Map();
const initPromises = new Map();

export const hasWebCrypto = () =>
  typeof window !== 'undefined' && Boolean(window.crypto?.subtle && window.crypto?.getRandomValues);

const utf8Encode = (str) => new TextEncoder().encode(String(str));
const utf8Decode = (buf) => new TextDecoder().decode(buf);

export const toBase64Url = (input) => {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};

export const fromBase64Url = (b64u) => {
  const padded = String(b64u).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(b64u).length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

// ---------------- Legacy v1 (read-only / non-SecureContext fallback) ----------------
export const generateRoomKey = (userId1, userId2) => {
  if (!userId1 || !userId2) return '';
  const sortedIds = [String(userId1), String(userId2)].sort();
  const combined = sortedIds.join('_');
  return LEGACY_SECRET
    ? CryptoJS.HmacSHA256(combined, LEGACY_SECRET).toString()
    : CryptoJS.SHA256(combined).toString();
};

export const encryptMessage = (message, roomKey) => {
  if (!message || !roomKey) return message;
  if (
    typeof message === 'string' &&
    (message.startsWith(E2EE_V1_PREFIX) ||
      message.startsWith(E2EE_V2_PREFIX) ||
      message.startsWith(E2EE_V3_PREFIX))
  ) {
    return message;
  }
  const encrypted = CryptoJS.AES.encrypt(String(message), roomKey).toString();
  return `${E2EE_V1_PREFIX}${encrypted}`;
};

export const decryptMessage = (cipherOrPlain, roomKey) => {
  if (!cipherOrPlain) return '';
  const str = String(cipherOrPlain);
  if (str.startsWith(E2EE_V2_PREFIX) || str.startsWith(E2EE_V3_PREFIX)) {
    return '[Encrypted message]';
  }
  if (!str.startsWith(E2EE_V1_PREFIX)) {
    return str;
  }
  if (!roomKey) return '[Encrypted message]';

  try {
    const ciphertext = str.slice(E2EE_V1_PREFIX.length);
    const decrypted = CryptoJS.AES.decrypt(ciphertext, roomKey);
    const utf8 = decrypted.toString(CryptoJS.enc.Utf8);
    return utf8 || '[Unable to decrypt message]';
  } catch {
    return '[Unable to decrypt message]';
  }
};

// ---------------- IndexedDB Identity Store (ECDH P-256) ----------------
const openKeyDb = () =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'userId' });
      }
      if (!db.objectStoreNames.contains(CHAT_ENV_STORE)) {
        db.createObjectStore(CHAT_ENV_STORE, { keyPath: 'conversationId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });

const hexToBytes = (hexStr) => {
  const clean = String(hexStr || '').trim();
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
};

const readChatEnvFromDb = async (conversationId) => {
  if (!conversationId) return null;
  if (chatEnvCache.has(conversationId)) {
    return chatEnvCache.get(conversationId);
  }
  try {
    const db = await openKeyDb();
    return await new Promise((resolve) => {
      if (!db.objectStoreNames.contains(CHAT_ENV_STORE)) {
        resolve(null);
        return;
      }
      const tx = db.transaction(CHAT_ENV_STORE, 'readonly');
      const store = tx.objectStore(CHAT_ENV_STORE);
      const req = store.get(String(conversationId));
      req.onsuccess = () => {
        if (req.result) chatEnvCache.set(conversationId, req.result);
        resolve(req.result || null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
};

const writeChatEnvToDb = async (envRecord) => {
  if (!envRecord?.conversationId) return;
  chatEnvCache.set(envRecord.conversationId, envRecord);
  try {
    const db = await openKeyDb();
    if (!db.objectStoreNames.contains(CHAT_ENV_STORE)) return;
    await new Promise((resolve) => {
      const tx = db.transaction(CHAT_ENV_STORE, 'readwrite');
      const store = tx.objectStore(CHAT_ENV_STORE);
      const req = store.put(envRecord);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {
    // Keep memory store isolated even if IndexedDB is blocked
  }
};

const readIdentityFromDb = async (userId) => {
  if (!userId) return null;
  if (memoryIdentityStore.has(userId)) {
    return memoryIdentityStore.get(userId);
  }
  try {
    const db = await openKeyDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(String(userId));
      req.onsuccess = () => {
        if (req.result) memoryIdentityStore.set(userId, req.result);
        resolve(req.result || null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
};

const writeIdentityToDb = async (record) => {
  if (!record?.userId) return;
  memoryIdentityStore.set(record.userId, record);
  try {
    const db = await openKeyDb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch {
    // Keep memory store even if IndexedDB is restricted
  }
};

const computePublicFingerprint = async (jwk) => {
  const raw = `${jwk.x}.${jwk.y}`;
  if (hasWebCrypto()) {
    const digest = await window.crypto.subtle.digest('SHA-256', utf8Encode(raw));
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16)
      .toUpperCase();
  }
  return CryptoJS.SHA256(raw).toString().slice(0, 16).toUpperCase();
};

const parsePublicJwk = (raw) => {
  if (!raw) return null;
  try {
    const jwk = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (jwk?.kty === 'EC' && jwk?.crv === 'P-256' && typeof jwk.x === 'string' && typeof jwk.y === 'string') {
      return { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y, ext: true };
    }
    return null;
  } catch {
    return null;
  }
};

const loadStoredPeerPubs = (myId) => {
  try {
    return JSON.parse(localStorage.getItem(`lr_e2ee_peer_pubs_${myId}`) || '{}') || {};
  } catch {
    return {};
  }
};

const rememberPeerPublicKey = async (myId, peerId, rawJwk) => {
  const jwk = parsePublicJwk(rawJwk);
  if (!jwk || !peerId) return null;
  const fp = await computePublicFingerprint(jwk);
  const fp8 = fp.slice(0, 8);
  const entry = { peerId: String(peerId), jwk, fp, fp8 };
  peerKeyCache.set(String(peerId), entry);
  peerKeyCache.set(`fp:${fp8}`, entry);

  if (myId) {
    try {
      const existing = loadStoredPeerPubs(myId);
      existing[fp8] = jwk;
      localStorage.setItem(`lr_e2ee_peer_pubs_${myId}`, JSON.stringify(existing));
    } catch {
      // ignore storage quota errors
    }
  }
  return entry;
};

/**
 * Ensures the signed-in user has a local non-extractable ECDH P-256 keypair in IndexedDB
 * and syncs its public JWK to the server if missing or changed.
 */
export const ensureE2eeIdentity = async (userId, token) => {
  if (!userId || !hasWebCrypto()) return null;
  const uid = String(userId);
  if (initPromises.has(uid)) {
    return initPromises.get(uid);
  }

  const task = (async () => {
    let record = await readIdentityFromDb(uid);
    if (!record || !record.activeFingerprint || !record.keysByFp?.[record.activeFingerprint]?.privateKey) {
      const keyPair = await window.crypto.subtle.generateKey(
        { name: 'ECDH', namedCurve: 'P-256' },
        false,
        ['deriveBits', 'deriveKey']
      );
      const pubRaw = await window.crypto.subtle.exportKey('jwk', keyPair.publicKey);
      const publicJwk = { kty: 'EC', crv: 'P-256', x: pubRaw.x, y: pubRaw.y, ext: true };
      const fp = await computePublicFingerprint(publicJwk);
      const prevKeys = record?.keysByFp || {};

      record = {
        userId: uid,
        activeFingerprint: fp,
        publicJwk,
        keysByFp: {
          ...prevKeys,
          [fp]: { publicJwk, privateKey: keyPair.privateKey, createdAt: Date.now() },
          [fp.slice(0, 8)]: { publicJwk, privateKey: keyPair.privateKey, createdAt: Date.now() }
        }
      };
      await writeIdentityToDb(record);
    }

    if (token) {
      try {
        const storedUser = JSON.parse(localStorage.getItem('user') || 'null');
        if (!storedUser?.e2eePublicKey || storedUser.e2eeKeyFingerprint !== record.activeFingerprint) {
          const res = await axios.put(
            `${API_URL}/api/auth/e2ee-key`,
            { publicKey: record.publicJwk },
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (storedUser && String(storedUser._id) === uid) {
            storedUser.e2eePublicKey = res.data?.e2eePublicKey || JSON.stringify(record.publicJwk);
            storedUser.e2eeKeyFingerprint = res.data?.e2eeKeyFingerprint || record.activeFingerprint;
            localStorage.setItem('user', JSON.stringify(storedUser));
          }
        }
      } catch {
        // Retry seamlessly on next initialization
      }
    }

    return record;
  })();

  initPromises.set(uid, task);
  try {
    return await task;
  } finally {
    initPromises.delete(uid);
  }
};

export const getIdentityKeyMaterial = async (userId, token) => {
  return ensureE2eeIdentity(userId, token);
};

export const importPeerPublicKey = async (rawJwk) => {
  const jwk = parsePublicJwk(rawJwk);
  if (!jwk || !hasWebCrypto()) return null;
  return window.crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );
};

export const getPeerE2eePublicKey = async (
  myId,
  peerId,
  peerHintObj = null,
  token = localStorage.getItem('token'),
  { forceRefresh = false } = {}
) => {
  if (!peerId) return null;
  const pid = String(peerId);

  if (!forceRefresh && peerHintObj?.e2eePublicKey) {
    return rememberPeerPublicKey(myId, pid, peerHintObj.e2eePublicKey);
  }

  if (!forceRefresh) {
    const cached = peerKeyCache.get(pid);
    if (cached?.jwk) return cached;
  }

  if (!token) {
    return peerHintObj?.e2eePublicKey
      ? rememberPeerPublicKey(myId, pid, peerHintObj.e2eePublicKey)
      : null;
  }
  try {
    const res = await axios.get(`${API_URL}/api/auth/e2ee-key/${pid}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.data?.e2eePublicKey) {
      return rememberPeerPublicKey(myId, pid, res.data.e2eePublicKey);
    }
  } catch {
    // Peer has not initialized ECDH key yet
  }
  if (peerHintObj?.e2eePublicKey) {
    return rememberPeerPublicKey(myId, pid, peerHintObj.e2eePublicKey);
  }
  return null;
};

const resolvePrivateKeyForFp8 = (record, fp8) => {
  if (!record) return null;
  if (fp8 && record.keysByFp?.[fp8]?.privateKey) return record.keysByFp[fp8].privateKey;
  const active = record.keysByFp?.[record.activeFingerprint];
  if (active?.privateKey) return active.privateKey;
  return null;
};

const resolvePeerEntryForFp8 = async (myId, peerId, fp8, peerHintObj, token) => {
  if (fp8) {
    const cachedFp = peerKeyCache.get(`fp:${fp8}`);
    if (cachedFp?.jwk) return cachedFp;
    if (myId) {
      const localStored = loadStoredPeerPubs(myId)[fp8];
      if (localStored) {
        return { peerId: String(peerId || ''), jwk: localStored, fp: fp8, fp8 };
      }
    }
  }
  const entry = await getPeerE2eePublicKey(myId, peerId, peerHintObj, token);
  if (fp8 && entry?.fp8 && entry.fp8 !== fp8) {
    return (await getPeerE2eePublicKey(myId, peerId, peerHintObj, token, { forceRefresh: true })) || entry;
  }
  return entry;
};

const deriveAesKeyFromPair = async (myPrivKey, peerJwk, infoString) => {
  const cacheKey = `${infoString}:${peerJwk.x}`;
  if (sharedChatKeyCache.has(cacheKey)) {
    return sharedChatKeyCache.get(cacheKey);
  }
  const peerPubCrypto = await importPeerPublicKey(peerJwk);
  if (!peerPubCrypto) return null;

  const sharedBits = await window.crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPubCrypto },
    myPrivKey,
    256
  );
  const hkdfBase = await window.crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);
  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: utf8Encode('LegalReach-Salt-v2'),
      info: utf8Encode(infoString)
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  sharedChatKeyCache.set(cacheKey, aesKey);
  return aesKey;
};

/**
 * Encrypts an arbitrary object or string using ECDH P-256 + HKDF-SHA-256 + AES-256-GCM.
 */
export const encryptWithPeerIdentity = async (
  myId,
  peerId,
  dataOrString,
  contextTag = 'chat',
  peerHintObj = null,
  token = localStorage.getItem('token')
) => {
  if (!hasWebCrypto() || !myId || !peerId) return null;
  const [identity, peerEntry] = await Promise.all([
    ensureE2eeIdentity(myId, token),
    getPeerE2eePublicKey(myId, peerId, peerHintObj, token)
  ]);
  if (!identity || !peerEntry?.jwk) return null;

  const myPrivKey = resolvePrivateKeyForFp8(identity, identity.activeFingerprint);
  if (!myPrivKey) return null;

  const senderFp8 = identity.activeFingerprint.slice(0, 8);
  const receiverFp8 = peerEntry.fp8;
  const convId = [String(myId), String(peerId)].sort().join('_');
  const aadStr = `${contextTag}:${convId}:${senderFp8}:${receiverFp8}`;

  const aesKey = await deriveAesKeyFromPair(myPrivKey, peerEntry.jwk, aadStr);
  if (!aesKey) return null;

  const plaintextStr = typeof dataOrString === 'string' ? dataOrString : JSON.stringify(dataOrString);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: utf8Encode(aadStr) },
    aesKey,
    utf8Encode(plaintextStr)
  );

  return `${E2EE_V2_PREFIX}${senderFp8}:${receiverFp8}:${toBase64Url(iv)}:${toBase64Url(cipherBuf)}`;
};

/**
 * Decrypts an `E2EE:v2:` envelope produced by `encryptWithPeerIdentity`.
 */
export const decryptWithPeerIdentity = async (
  envelopeStr,
  myId,
  peerId,
  contextTag = 'chat',
  peerHintObj = null,
  token = localStorage.getItem('token')
) => {
  if (!envelopeStr || typeof envelopeStr !== 'string' || !envelopeStr.startsWith(E2EE_V2_PREFIX)) {
    return null;
  }
  if (!hasWebCrypto() || !myId || !peerId) return null;

  const parts = envelopeStr.slice(E2EE_V2_PREFIX.length).split(':');
  if (parts.length !== 4) return null;
  const [senderFp8, receiverFp8, ivB64, ctB64] = parts;

  const identity = await ensureE2eeIdentity(myId, token);
  if (!identity) return null;

  // Match whichever side of the pair matches our stored fingerprint (sender or receiver)
  const myPrivAsReceiver = resolvePrivateKeyForFp8(identity, receiverFp8);
  const myPrivAsSender = resolvePrivateKeyForFp8(identity, senderFp8);
  const amReceiver = Boolean(identity.keysByFp?.[receiverFp8]);
  const candidatePriv = amReceiver ? myPrivAsReceiver : myPrivAsSender || myPrivAsReceiver;
  if (!candidatePriv) return null;

  const peerFp8 = amReceiver ? senderFp8 : receiverFp8;
  const peerEntry = await resolvePeerEntryForFp8(myId, peerId, peerFp8, peerHintObj, token);
  if (!peerEntry?.jwk) return null;

  const convId = [String(myId), String(peerId)].sort().join('_');
  const aadStr = `${contextTag}:${convId}:${senderFp8}:${receiverFp8}`;

  const tryDecrypt = async (privKey, pubJwk) => {
    const aesKey = await deriveAesKeyFromPair(privKey, pubJwk, aadStr);
    if (!aesKey) return null;
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64Url(ivB64), additionalData: utf8Encode(aadStr) },
      aesKey,
      fromBase64Url(ctB64)
    );
    return utf8Decode(plainBuf);
  };

  try {
    return await tryDecrypt(candidatePriv, peerEntry.jwk);
  } catch {
    // Retry with latest fetched peer key or alternate private key if rotated
    if (peerEntry.fp8 !== peerFp8) return null;
    const freshPeer = await getPeerE2eePublicKey(myId, peerId, null, token);
    if (freshPeer?.jwk) {
      try {
        return await tryDecrypt(candidatePriv, freshPeer.jwk);
      } catch {
        return null;
      }
    }
    return null;
  }
};

// ---------------- Isolated Per-Chat Environment & E2EE:v3 ----------------
const getConvIdLocal = (a, b) => [String(a), String(b)].sort().join('_');

const clearConversationDerivedKeys = (conversationId) => {
  for (const key of chatEnvKeyCache.keys()) {
    if (key.startsWith(`${conversationId}:`)) {
      chatEnvKeyCache.delete(key);
    }
  }
};

export const ensureChatEnvironment = async (
  myId,
  peerId,
  token = localStorage.getItem('token'),
  { forceRefresh = false } = {}
) => {
  if (!myId || !peerId) return null;
  const convId = getConvIdLocal(myId, peerId);

  if (!forceRefresh) {
    const cached = chatEnvCache.get(convId);
    if (cached?.roomSalt && cached?.roomSecret) return cached;
    const fromDb = await readChatEnvFromDb(convId);
    if (fromDb?.roomSalt && fromDb?.roomSecret) return fromDb;
  }

  if (!token) return readChatEnvFromDb(convId);

  const pendingKey = `${convId}:${forceRefresh ? 'refresh' : 'init'}`;
  if (chatEnvPromises.has(pendingKey)) {
    return chatEnvPromises.get(pendingKey);
  }

  const task = (async () => {
    try {
      const res = await axios.get(`${API_URL}/api/chat/env/${peerId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data?.conversationId && res.data?.roomSalt && res.data?.roomSecret) {
        await writeChatEnvToDb(res.data);
        return res.data;
      }
      return null;
    } catch {
      return readChatEnvFromDb(convId);
    } finally {
      chatEnvPromises.delete(pendingKey);
    }
  })();

  chatEnvPromises.set(pendingKey, task);
  return task;
};

export const rotateChatEnvironment = async (
  myId,
  peerId,
  token = localStorage.getItem('token')
) => {
  if (!myId || !peerId || !token) return null;
  const convId = getConvIdLocal(myId, peerId);
  const res = await axios.post(
    `${API_URL}/api/chat/env/${peerId}/rotate`,
    {},
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (res.data?.conversationId && res.data?.roomSalt && res.data?.roomSecret) {
    clearConversationDerivedKeys(convId);
    await writeChatEnvToDb(res.data);
    return res.data;
  }
  return null;
};

const derivePerChatAesKey = async (convId, envEntry) => {
  if (!hasWebCrypto() || !envEntry?.roomSalt || !envEntry?.roomSecret) return null;
  const version = Number(envEntry.keyVersion || 1);
  const fp8 = String(envEntry.envFingerprint || '').replace(/^ENV-/, '');
  const cacheKey = `${convId}:v${version}:${fp8}`;
  if (chatEnvKeyCache.has(cacheKey)) {
    return chatEnvKeyCache.get(cacheKey);
  }

  const hkdfBase = await window.crypto.subtle.importKey(
    'raw',
    hexToBytes(envEntry.roomSecret),
    'HKDF',
    false,
    ['deriveKey']
  );
  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: hexToBytes(envEntry.roomSalt),
      info: utf8Encode(`LegalReach-ChatEnv-v3:${convId}:v${version}`)
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );

  chatEnvKeyCache.set(cacheKey, aesKey);
  return aesKey;
};

export const encryptWithChatEnv = async (
  myId,
  peerId,
  dataOrString,
  token = localStorage.getItem('token')
) => {
  if (!hasWebCrypto() || !myId || !peerId) return null;
  const env = await ensureChatEnvironment(myId, peerId, token);
  if (!env?.roomSalt || !env?.roomSecret) return null;

  const convId = env.conversationId || getConvIdLocal(myId, peerId);
  const keyVersion = Number(env.keyVersion || 1);
  const fp8 = String(env.envFingerprint || 'CHATENV1').replace(/^ENV-/, '');
  const aesKey = await derivePerChatAesKey(convId, env);
  if (!aesKey) return null;

  const aadStr = `${convId}:v${keyVersion}:${fp8}`;
  const plaintextStr = typeof dataOrString === 'string' ? dataOrString : JSON.stringify(dataOrString);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const cipherBuf = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: utf8Encode(aadStr) },
    aesKey,
    utf8Encode(plaintextStr)
  );

  return `${E2EE_V3_PREFIX}${keyVersion}:${fp8}:${toBase64Url(iv)}:${toBase64Url(cipherBuf)}`;
};

export const decryptWithChatEnv = async (
  envelopeStr,
  myId,
  peerId,
  token = localStorage.getItem('token')
) => {
  if (!envelopeStr || typeof envelopeStr !== 'string' || !envelopeStr.startsWith(E2EE_V3_PREFIX)) {
    return null;
  }
  if (!hasWebCrypto() || !myId || !peerId) return null;

  const parts = envelopeStr.slice(E2EE_V3_PREFIX.length).split(':');
  if (parts.length !== 4) return null;
  const [versionStr, fp8, ivB64, ctB64] = parts;
  const targetVersion = Number(versionStr);
  const convId = getConvIdLocal(myId, peerId);

  const pickKeyEntry = (env) => {
    if (!env) return null;
    if (Number(env.keyVersion || 1) === targetVersion) return env;
    if (Array.isArray(env.previousKeys)) {
      return env.previousKeys.find((k) => Number(k.keyVersion) === targetVersion) || null;
    }
    return null;
  };

  let env = await ensureChatEnvironment(myId, peerId, token);
  let keyEntry = pickKeyEntry(env);
  if (!keyEntry) {
    env = await ensureChatEnvironment(myId, peerId, token, { forceRefresh: true });
    keyEntry = pickKeyEntry(env);
  }
  if (!keyEntry) return null;

  try {
    const aesKey = await derivePerChatAesKey(convId, keyEntry);
    if (!aesKey) return null;
    const aadStr = `${convId}:v${targetVersion}:${fp8}`;
    const plainBuf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64Url(ivB64), additionalData: utf8Encode(aadStr) },
      aesKey,
      fromBase64Url(ctB64)
    );
    return utf8Decode(plainBuf);
  } catch {
    return null;
  }
};

// ---------------- High-level Chat Encryption / Decryption ----------------
export const encryptChatPayload = async (
  myId,
  peerId,
  payloadOrText,
  peerHintObj = null,
  token = localStorage.getItem('token')
) => {
  const v3 = await encryptWithChatEnv(myId, peerId, payloadOrText, token);
  if (v3) {
    return { cipher: v3, version: 3 };
  }
  const v2 = await encryptWithPeerIdentity(myId, peerId, payloadOrText, 'chat', peerHintObj, token);
  if (v2) {
    return { cipher: v2, version: 2 };
  }
  const plainStr = typeof payloadOrText === 'string' ? payloadOrText : JSON.stringify(payloadOrText);
  return {
    cipher: encryptMessage(plainStr, generateRoomKey(myId, peerId)),
    version: 1
  };
};

export const parseDecryptedChatEnvelope = (plainStr) => {
  if (typeof plainStr === 'string' && plainStr.startsWith('{')) {
    try {
      const obj = JSON.parse(plainStr);
      if (obj && obj.__lre2ee === 2) {
        return {
          text: obj.text || '',
          files: Array.isArray(obj.files) ? obj.files : null,
          audio: obj.audio || null
        };
      }
    } catch {
      // treat as regular plain text
    }
  }
  return { text: plainStr || '', files: null, audio: null };
};

export const decryptChatPayload = async (
  rawText,
  myId,
  peerId,
  peerHintObj = null,
  token = localStorage.getItem('token')
) => {
  if (!rawText) return { text: '', files: null, audio: null, decrypted: true };
  const str = String(rawText);

  if (str.startsWith(E2EE_V3_PREFIX)) {
    const plain = await decryptWithChatEnv(str, myId, peerId, token);
    if (plain === null) {
      return {
        text: '[Encrypted with an isolated chat key]',
        files: null,
        audio: null,
        decrypted: false
      };
    }
    return { ...parseDecryptedChatEnvelope(plain), decrypted: true };
  }

  if (str.startsWith(E2EE_V2_PREFIX)) {
    const plain = await decryptWithPeerIdentity(str, myId, peerId, 'chat', peerHintObj, token);
    if (plain === null) {
      return {
        text: '[Encrypted with an unavailable device key]',
        files: null,
        audio: null,
        decrypted: false
      };
    }
    return { ...parseDecryptedChatEnvelope(plain), decrypted: true };
  }

  if (str.startsWith(E2EE_V1_PREFIX)) {
    const plain = decryptMessage(str, generateRoomKey(myId, peerId));
    return { ...parseDecryptedChatEnvelope(plain), decrypted: !plain.startsWith('[Unable to decrypt') };
  }

  return { ...parseDecryptedChatEnvelope(str), decrypted: true };
};

// ---------------- Client-Side Encrypted File & Voice Blob Helpers ----------------
/**
 * Encrypts a File/Blob client-side with a fresh 256-bit AES-GCM key before upload.
 * Output binary format: [MAGIC "LRE2" (4B)] [IV (12B)] [AES-GCM ciphertext+tag]
 */
export const encryptFileForE2EE = async (fileOrBlob) => {
  if (!hasWebCrypto() || !fileOrBlob) {
    return null;
  }

  const rawKey = window.crypto.getRandomValues(new Uint8Array(32));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await window.crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['encrypt']);
  const plainBuf = await fileOrBlob.arrayBuffer();
  const cipherBuf = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, plainBuf);
  const cipherBytes = new Uint8Array(cipherBuf);

  const packed = new Uint8Array(FILE_MAGIC.length + iv.length + cipherBytes.length);
  packed.set(FILE_MAGIC, 0);
  packed.set(iv, FILE_MAGIC.length);
  packed.set(cipherBytes, FILE_MAGIC.length + iv.length);

  const encFile = new File([packed], `e2ee-${Date.now()}.lrenc`, { type: 'application/octet-stream' });
  return {
    encryptedFile: encFile,
    keyB64: toBase64Url(rawKey),
    origName: fileOrBlob.name || `voice-${Date.now()}.webm`,
    origMimeType: fileOrBlob.type || 'application/octet-stream',
    origSize: fileOrBlob.size || plainBuf.byteLength
  };
};

/**
 * Downloads an encrypted `.lrenc` attachment blob and decrypts it in browser memory into an ObjectURL.
 */
export const decryptFileFromE2EE = async (
  url,
  keyB64,
  mimeType = 'application/octet-stream',
  token = localStorage.getItem('token')
) => {
  if (!url) return '';
  if (!keyB64 || !hasWebCrypto()) return url;

  const cacheKey = `${url}::${keyB64}`;
  if (decryptedBlobCache.has(cacheKey)) {
    return decryptedBlobCache.get(cacheKey);
  }

  let rawBuf = null;
  try {
    const directRes = await fetch(url);
    if (directRes.ok) {
      rawBuf = await directRes.arrayBuffer();
    }
  } catch {
    // Fall back to authenticated proxy if CORS blocks third-party fetch
  }

  if (!rawBuf && token) {
    const proxyRes = await fetch(`${API_URL}/api/chat/blob-proxy?url=${encodeURIComponent(url)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (proxyRes.ok) {
      rawBuf = await proxyRes.arrayBuffer();
    }
  }

  if (!rawBuf) {
    throw new Error('Failed to fetch encrypted attachment');
  }

  const bytes = new Uint8Array(rawBuf);
  const hasMagic = FILE_MAGIC.every((b, idx) => bytes[idx] === b);
  if (!hasMagic || bytes.length <= FILE_MAGIC.length + 12 + 16) {
    // Plaintext legacy file fallback
    const fallbackUrl = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
    decryptedBlobCache.set(cacheKey, fallbackUrl);
    return fallbackUrl;
  }

  const ivStart = FILE_MAGIC.length;
  const iv = bytes.slice(ivStart, ivStart + 12);
  const cipher = bytes.slice(ivStart + 12);
  const aesKey = await window.crypto.subtle.importKey('raw', fromBase64Url(keyB64), 'AES-GCM', false, ['decrypt']);
  const plainBuf = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, cipher);

  const objectUrl = URL.createObjectURL(new Blob([plainBuf], { type: mimeType }));
  decryptedBlobCache.set(cacheKey, objectUrl);
  return objectUrl;
};

export const clearE2eeSessionCaches = () => {
  decryptedBlobCache.forEach((blobUrl) => {
    try {
      URL.revokeObjectURL(blobUrl);
    } catch {
      // ignore revoke error
    }
  });
  decryptedBlobCache.clear();
  memoryIdentityStore.clear();
  peerKeyCache.clear();
  sharedChatKeyCache.clear();
  chatEnvCache.clear();
  chatEnvKeyCache.clear();
  chatEnvPromises.clear();
  initPromises.clear();
};
