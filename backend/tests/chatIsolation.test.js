import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import bcryptjs from 'bcryptjs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioClient } from 'socket.io-client';

jest.setTimeout(30000);

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-chat-isolation-key-123456';
process.env.DATA_ENCRYPTION_KEY = process.env.DATA_ENCRYPTION_KEY || 'test-data-key-chat-isolation-123456';

const { io, server } = await import('../index.js');
const { default: User } = await import('../models/user.js');
const { default: Request } = await import('../models/Request.js');
const { default: Message } = await import('../models/Message.js');
const { default: ChatEnvironment } = await import('../models/ChatEnvironment.js');
const { getConversationId } = await import('../socket/authz.js');
const {
  CHAT_ENC_V2_PREFIX,
  getOrCreateChatEnvironment,
  rotateChatEnvironment,
  serializeClientChatEnvironment,
  encryptMessagePayloadWithChatEnv,
  decryptMessageObjectWithChatEnv
} = await import('../utils/chatVaultCrypto.js');

const signToken = (userId) => jwt.sign({ id: String(userId) }, process.env.JWT_SECRET, { expiresIn: '1h' });

const connectClientSocket = (baseUrl, token) =>
  new Promise((resolve, reject) => {
    const client = ioClient(baseUrl, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
      reconnection: false
    });
    const timer = setTimeout(() => {
      client.disconnect();
      reject(new Error('Timed out connecting socket.io-client'));
    }, 5000);
    client.on('connect', () => {
      clearTimeout(timer);
      resolve(client);
    });
    client.on('connect_error', (err) => {
      clearTimeout(timer);
      client.disconnect();
      reject(err);
    });
  });

const emitWithAck = (socket, event, payload) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ack on ${event}`)), 5000);
    socket.emit(event, payload, (ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });

describe('Per-Chat Isolated Cryptographic Environment & Encrypted Storage', () => {
  let mongoServer;
  let baseUrl;
  let clientA;
  let clientB;
  let lawyerA;
  let strangerUser;
  let tokenClientB;
  let tokenStranger;
  const openSockets = [];

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const passwordHash = await bcryptjs.hash('TestPass123!', 10);
    [clientA, clientB, lawyerA, strangerUser] = await Promise.all([
      User.create({ name: 'Client A', email: 'clienta-iso@test.local', password: passwordHash, role: 'client', isVerified: true }),
      User.create({ name: 'Client B', email: 'clientb-iso@test.local', password: passwordHash, role: 'client', isVerified: true }),
      User.create({ name: 'Advocate A', email: 'lawyera-iso@test.local', password: passwordHash, role: 'lawyer', isVerified: true, verificationStatus: 'approved' }),
      User.create({ name: 'Stranger User', email: 'stranger-iso@test.local', password: passwordHash, role: 'client', isVerified: true })
    ]);

    await Promise.all([
      Request.create({ sender: clientA._id, receiver: lawyerA._id, status: 'accepted' }),
      Request.create({ sender: clientB._id, receiver: lawyerA._id, status: 'accepted' })
    ]);

    tokenClientB = signToken(clientB._id);
    tokenStranger = signToken(strangerUser._id);
  });

  afterAll(async () => {
    openSockets.forEach((s) => {
      try {
        s.disconnect();
      } catch {
        // ignore cleanup error
      }
    });
    await new Promise((resolve) => {
      io.close(() => {
        server.close(() => resolve());
      });
    });
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  test('provisions distinct salts, secrets, and fingerprints per chat and encrypts roomSalt at rest', async () => {
    const env1 = await getOrCreateChatEnvironment(clientA._id, lawyerA._id);
    const env2 = await getOrCreateChatEnvironment(clientB._id, lawyerA._id);
    const env1Reversed = await getOrCreateChatEnvironment(lawyerA._id, clientA._id);

    expect(env1Reversed._id.toString()).toBe(env1._id.toString());
    expect(env1Reversed.envFingerprint).toBe(env1.envFingerprint);

    expect(env1.conversationId).toBe(getConversationId(clientA._id, lawyerA._id));
    expect(env2.conversationId).toBe(getConversationId(clientB._id, lawyerA._id));
    expect(env1.conversationId).not.toBe(env2.conversationId);

    expect(env1.envFingerprint).toMatch(/^ENV-[A-F0-9]{8}$/);
    expect(env2.envFingerprint).toMatch(/^ENV-[A-F0-9]{8}$/);
    expect(env1.envFingerprint).not.toBe(env2.envFingerprint);

    expect(env1.roomSalt).not.toBe(env2.roomSalt);
    expect(env1.wrappedSecret.startsWith('ENC:chatwrap:')).toBe(true);
    expect(env1.wrappedSecret).not.toBe(env2.wrappedSecret);

    const clientEnv1 = serializeClientChatEnvironment(env1);
    const clientEnv2 = serializeClientChatEnvironment(env2);
    expect(clientEnv1.roomSecret).not.toBe(clientEnv2.roomSecret);

    const rawEnv1 = await ChatEnvironment.findById(env1._id).lean();
    expect(rawEnv1.roomSalt.startsWith('ENC:v1:')).toBe(true);
    expect(rawEnv1.wrappedSecret.startsWith('ENC:chatwrap:')).toBe(true);
  });

  test('isolates ENC:v2 stored ciphertexts across different chats and tampered conversationIds', async () => {
    const env1 = await getOrCreateChatEnvironment(clientA._id, lawyerA._id);
    const env2 = await getOrCreateChatEnvironment(clientB._id, lawyerA._id);

    const encryptedPayload = encryptMessagePayloadWithChatEnv(
      {
        conversationId: env1.conversationId,
        message: 'Confidential matter A',
        audioUrl: 'https://res.cloudinary.com/demo/video/upload/v1/voice-a.webm',
        fileUrl: 'https://res.cloudinary.com/demo/raw/upload/v1/brief-a.pdf',
        fileName: 'brief-a.pdf',
        attachments: [
          {
            url: 'https://res.cloudinary.com/demo/raw/upload/v1/annexure-1.pdf',
            name: 'annexure-1.pdf',
            mimeType: 'application/pdf'
          }
        ]
      },
      env1
    );

    expect(encryptedPayload.envVersion).toBe(1);
    expect(encryptedPayload.message.startsWith(`${CHAT_ENC_V2_PREFIX}1:`)).toBe(true);
    expect(encryptedPayload.audioUrl.startsWith(`${CHAT_ENC_V2_PREFIX}1:`)).toBe(true);
    expect(encryptedPayload.fileUrl.startsWith(`${CHAT_ENC_V2_PREFIX}1:`)).toBe(true);
    expect(encryptedPayload.fileName.startsWith(`${CHAT_ENC_V2_PREFIX}1:`)).toBe(true);
    expect(encryptedPayload.attachments[0].url.startsWith(`${CHAT_ENC_V2_PREFIX}1:`)).toBe(true);
    expect(encryptedPayload.attachments[0].name.startsWith(`${CHAT_ENC_V2_PREFIX}1:`)).toBe(true);

    expect(encryptedPayload.message).not.toContain('Confidential');
    expect(encryptedPayload.fileName).not.toContain('brief-a');

    const matchingDecrypted = decryptMessageObjectWithChatEnv(encryptedPayload, env1);
    expect(matchingDecrypted.message).toBe('Confidential matter A');
    expect(matchingDecrypted.audioUrl).toBe('https://res.cloudinary.com/demo/video/upload/v1/voice-a.webm');
    expect(matchingDecrypted.fileUrl).toBe('https://res.cloudinary.com/demo/raw/upload/v1/brief-a.pdf');
    expect(matchingDecrypted.fileName).toBe('brief-a.pdf');
    expect(matchingDecrypted.attachments[0].url).toBe('https://res.cloudinary.com/demo/raw/upload/v1/annexure-1.pdf');
    expect(matchingDecrypted.attachments[0].name).toBe('annexure-1.pdf');

    const origErr = console.error;
    console.error = () => {};
    try {
      const wrongEnvDecrypted = decryptMessageObjectWithChatEnv(encryptedPayload, env2);
      expect(wrongEnvDecrypted.message).toBe(encryptedPayload.message);
      expect(wrongEnvDecrypted.fileUrl).toBe(encryptedPayload.fileUrl);
      expect(wrongEnvDecrypted.attachments[0].url).toBe(encryptedPayload.attachments[0].url);

      const tamperedConvDecrypted = decryptMessageObjectWithChatEnv(
        { ...encryptedPayload, conversationId: env2.conversationId },
        env1
      );
      expect(tamperedConvDecrypted.message).toBe(encryptedPayload.message);
    } finally {
      console.error = origErr;
    }
  });

  test('rotates per-chat keys without losing access to prior keyVersion messages', async () => {
    const envBefore = await getOrCreateChatEnvironment(clientA._id, lawyerA._id);
    const msgV1 = encryptMessagePayloadWithChatEnv(
      { conversationId: envBefore.conversationId, message: 'Message under key v1' },
      envBefore
    );

    const envAfter = await rotateChatEnvironment(clientA._id, lawyerA._id);
    expect(envAfter.keyVersion).toBe((envBefore.keyVersion || 1) + 1);
    expect(envAfter.envFingerprint).not.toBe(envBefore.envFingerprint);
    expect(envAfter.roomSalt).not.toBe(envBefore.roomSalt);
    expect(envAfter.keyHistory.length).toBeGreaterThanOrEqual(1);

    const msgV2 = encryptMessagePayloadWithChatEnv(
      { conversationId: envAfter.conversationId, message: 'Message under key v2' },
      envAfter
    );
    expect(msgV2.envVersion).toBe(envAfter.keyVersion);
    expect(msgV2.message.startsWith(`${CHAT_ENC_V2_PREFIX}${envAfter.keyVersion}:`)).toBe(true);

    const decV1WithRotated = decryptMessageObjectWithChatEnv(msgV1, envAfter);
    const decV2WithRotated = decryptMessageObjectWithChatEnv(msgV2, envAfter);
    expect(decV1WithRotated.message).toBe('Message under key v1');
    expect(decV2WithRotated.message).toBe('Message under key v2');

    const serialized = serializeClientChatEnvironment(envAfter);
    expect(serialized.keyVersion).toBe(envAfter.keyVersion);
    expect(serialized.previousKeys.some((k) => k.keyVersion === (envBefore.keyVersion || 1))).toBe(true);
  });

  test('enforces auth on /api/chat/env routes and persists ENC:v2 isolated ciphertexts via Socket.IO', async () => {
    const unauthEnvRes = await fetch(`${baseUrl}/api/chat/env/${lawyerA._id}`, {
      headers: { Authorization: `Bearer ${tokenStranger}` }
    });
    expect(unauthEnvRes.status).toBe(403);

    const unauthRotateRes = await fetch(`${baseUrl}/api/chat/env/${lawyerA._id}/rotate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenStranger}` }
    });
    expect(unauthRotateRes.status).toBe(403);

    const envRes = await fetch(`${baseUrl}/api/chat/env/${lawyerA._id}`, {
      headers: { Authorization: `Bearer ${tokenClientB}` }
    });
    expect(envRes.status).toBe(200);
    const initialEnv = await envRes.json();
    expect(initialEnv.keyVersion).toBe(1);
    expect(initialEnv.envFingerprint).toMatch(/^ENV-[A-F0-9]{8}$/);
    expect(initialEnv.roomSalt).toHaveLength(64);
    expect(initialEnv.roomSecret).toHaveLength(64);

    const socket = await connectClientSocket(baseUrl, tokenClientB);
    openSockets.push(socket);

    const ack1 = await emitWithAck(socket, 'message:send', {
      to: String(lawyerA._id),
      text: 'Hello isolated chamber',
      type: 'text',
      isE2EE: false,
      tempId: 'iso-msg-1'
    });
    expect(ack1?.ok).toBe(true);
    expect(ack1.message.text).toBe('Hello isolated chamber');
    expect(ack1.message.envFingerprint).toBe(initialEnv.envFingerprint);

    const rawDbMsg1 = await Message.findById(ack1.message._id).lean();
    expect(rawDbMsg1.envVersion).toBe(1);
    expect(rawDbMsg1.message.startsWith(`${CHAT_ENC_V2_PREFIX}1:`)).toBe(true);
    expect(rawDbMsg1.message).not.toContain('Hello isolated chamber');

    const convsRes = await fetch(`${baseUrl}/api/chat/conversations`, {
      headers: { Authorization: `Bearer ${tokenClientB}` }
    });
    expect(convsRes.status).toBe(200);
    const convs = await convsRes.json();
    const convEntry = convs.find((c) => c._id === String(lawyerA._id));
    expect(convEntry).toBeDefined();
    expect(convEntry.envFingerprint).toBe(initialEnv.envFingerprint);
    expect(convEntry.keyVersion).toBe(1);
    expect(convEntry.lastMessage?.text).toBe('Hello isolated chamber');

    const rotateRes = await fetch(`${baseUrl}/api/chat/env/${lawyerA._id}/rotate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenClientB}` }
    });
    expect(rotateRes.status).toBe(200);
    const rotatedEnv = await rotateRes.json();
    expect(rotatedEnv.keyVersion).toBe(2);
    expect(rotatedEnv.envFingerprint).not.toBe(initialEnv.envFingerprint);
    expect(rotatedEnv.previousKeys.length).toBe(1);
    expect(rotatedEnv.previousKeys[0].keyVersion).toBe(1);

    const ack2 = await emitWithAck(socket, 'message:send', {
      to: String(lawyerA._id),
      text: 'Post-rotation secret',
      type: 'text',
      isE2EE: false,
      tempId: 'iso-msg-2'
    });
    expect(ack2?.ok).toBe(true);
    expect(ack2.message.text).toBe('Post-rotation secret');
    expect(ack2.message.envFingerprint).toBe(rotatedEnv.envFingerprint);

    const rawDbMsg2 = await Message.findById(ack2.message._id).lean();
    expect(rawDbMsg2.envVersion).toBe(2);
    expect(rawDbMsg2.message.startsWith(`${CHAT_ENC_V2_PREFIX}2:`)).toBe(true);
    expect(rawDbMsg2.message).not.toContain('Post-rotation secret');

    const historyRes = await fetch(`${baseUrl}/api/chat/history/${lawyerA._id}`, {
      headers: { Authorization: `Bearer ${tokenClientB}` }
    });
    expect(historyRes.status).toBe(200);
    const history = await historyRes.json();
    expect(history.map((m) => m.message)).toEqual([
      'Hello isolated chamber',
      'Post-rotation secret'
    ]);

    const updatedEnvDoc = await ChatEnvironment.findOne({ conversationId: initialEnv.conversationId });
    expect(updatedEnvDoc.messageCount).toBe(2);
  });
});
