import { describe, test, expect, beforeAll, afterAll, beforeEach } from '@jest/globals';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { io as ioc } from 'socket.io-client';
import { server, io } from '../index.js';
import User from '../models/user.js';
import Request from '../models/Request.js';
import Message from '../models/Message.js';
import { getConversationId } from '../socket/authz.js';

let mongoServer;
let baseUrl;
let clientUser;
let lawyerUser;
let strangerUser;
let clientToken;
let lawyerToken;
let strangerToken;

const openSockets = [];

const connectSocket = (token) =>
  new Promise((resolve, reject) => {
    const socket = ioc(baseUrl, {
      auth: token !== undefined ? { token } : undefined,
      transports: ['websocket'],
      reconnection: false,
      forceNew: true
    });
    openSockets.push(socket);
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', (err) => reject(err));
  });

const emitWithAck = (socket, event, payload) =>
  new Promise((resolve) => {
    socket.emit(event, payload, (ack) => resolve(ack));
  });

const waitForEvent = (socket, event, timeoutMs = 4000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });

describe('LegalReach Socket.io real-time integration', () => {
  beforeAll(async () => {
    if (!process.env.JWT_SECRET) {
      process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
    }
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  beforeEach(async () => {
    while (openSockets.length > 0) {
      const s = openSockets.pop();
      if (s.connected) s.disconnect();
    }
    await Promise.all([User.deleteMany({}), Request.deleteMany({}), Message.deleteMany({})]);

    clientUser = await User.create({
      name: 'Alice Client',
      email: 'alice@example.com',
      password: 'hashed_password_1',
      role: 'client',
      isVerified: true
    });

    lawyerUser = await User.create({
      name: 'Advocate Bob',
      email: 'bob@example.com',
      password: 'hashed_password_2',
      role: 'lawyer',
      isVerified: true,
      verificationStatus: 'approved'
    });

    strangerUser = await User.create({
      name: 'Eve Stranger',
      email: 'eve@example.com',
      password: 'hashed_password_3',
      role: 'client',
      isVerified: true
    });

    await Request.create({
      sender: clientUser._id,
      receiver: lawyerUser._id,
      status: 'accepted'
    });

    clientToken = jwt.sign({ id: clientUser._id.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });
    lawyerToken = jwt.sign({ id: lawyerUser._id.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });
    strangerToken = jwt.sign({ id: strangerUser._id.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });
  });

  afterAll(async () => {
    while (openSockets.length > 0) {
      const s = openSockets.pop();
      if (s.connected) s.disconnect();
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    await new Promise((resolve) => io.close(resolve));
    if (server.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  test('GET /health responds with ok status', async () => {
    const res = await fetch(`${baseUrl}/health`);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.status).toBe('ok');
  });

  test('rejects unauthenticated socket connections', async () => {
    await expect(connectSocket(undefined)).rejects.toThrow(/token required/i);
    await expect(connectSocket('invalid.jwt.token')).rejects.toThrow(/invalid or expired/i);
  });

  test('delivers message:send to authorized receiver and persists message in MongoDB', async () => {
    const aliceSocket = await connectSocket(clientToken);
    const bobSocket = await connectSocket(lawyerToken);

    const incomingPromise = waitForEvent(bobSocket, 'message:new');
    const ack = await emitWithAck(aliceSocket, 'message:send', {
      to: lawyerUser._id.toString(),
      text: 'Hello Advocate Bob',
      type: 'text',
      tempId: 'tmp-101'
    });

    expect(ack.ok).toBe(true);
    expect(ack.message.text).toBe('Hello Advocate Bob');
    expect(ack.message.senderId).toBe(clientUser._id.toString());
    expect(ack.message.tempId).toBe('tmp-101');

    const received = await incomingPromise;
    expect(received._id).toBe(ack.message._id);
    expect(received.text).toBe('Hello Advocate Bob');

    const stored = await Message.findById(ack.message._id);
    expect(stored).not.toBeNull();
    expect(stored.status).toBe('delivered');
  });

  test('relays typing indicator between authorized users', async () => {
    const aliceSocket = await connectSocket(clientToken);
    const bobSocket = await connectSocket(lawyerToken);

    const typingPromise = waitForEvent(bobSocket, 'typing');
    const ack = await emitWithAck(aliceSocket, 'typing', {
      to: lawyerUser._id.toString(),
      isTyping: true
    });

    expect(ack.ok).toBe(true);
    const event = await typingPromise;
    expect(event).toEqual({
      from: clientUser._id.toString(),
      isTyping: true
    });
  });

  test('marks unread messages as read and emits message:read receipt to sender', async () => {
    const aliceSocket = await connectSocket(clientToken);
    const bobSocket = await connectSocket(lawyerToken);

    const incomingPromise = waitForEvent(bobSocket, 'message:new');
    const sendAck = await emitWithAck(aliceSocket, 'message:send', {
      to: lawyerUser._id.toString(),
      text: 'Please review the agreement',
      type: 'text'
    });
    await incomingPromise;

    const convId = getConversationId(clientUser._id, lawyerUser._id);
    const readReceiptPromise = waitForEvent(aliceSocket, 'message:read');

    const readAck = await emitWithAck(bobSocket, 'message:read', {
      conversationId: convId,
      peerId: clientUser._id.toString()
    });

    expect(readAck.ok).toBe(true);
    const receipt = await readReceiptPromise;
    expect(receipt).toEqual({
      conversationId: convId,
      readerId: lawyerUser._id.toString()
    });

    const updated = await Message.findById(sendAck.message._id);
    expect(updated.status).toBe('read');
  });

  test('blocks unauthorized recipient for message:send, typing, and call:invite', async () => {
    const eveSocket = await connectSocket(strangerToken);
    const bobSocket = await connectSocket(lawyerToken);

    let bobReceivedUnauthorized = false;
    bobSocket.on('message:new', () => {
      bobReceivedUnauthorized = true;
    });
    bobSocket.on('typing', () => {
      bobReceivedUnauthorized = true;
    });
    bobSocket.on('call:invite', () => {
      bobReceivedUnauthorized = true;
    });

    const msgAck = await emitWithAck(eveSocket, 'message:send', {
      to: lawyerUser._id.toString(),
      text: 'Unsolicited spam',
      type: 'text'
    });
    expect(msgAck.ok).toBe(false);
    expect(msgAck.error).toMatch(/unauthorized recipient/i);

    const typingAck = await emitWithAck(eveSocket, 'typing', {
      to: lawyerUser._id.toString(),
      isTyping: true
    });
    expect(typingAck.ok).toBe(false);
    expect(typingAck.error).toMatch(/unauthorized recipient/i);

    const callAck = await emitWithAck(eveSocket, 'call:invite', {
      to: lawyerUser._id.toString(),
      callType: 'video',
      offer: { type: 'offer', sdp: 'fake-sdp' }
    });
    expect(callAck.ok).toBe(false);
    expect(callAck.error).toMatch(/unauthorized recipient/i);

    await new Promise((r) => setTimeout(r, 150));
    expect(bobReceivedUnauthorized).toBe(false);
  });

  test('relays E2EE encrypted call:invite, call:answer, and call:ice payloads between authorized users', async () => {
    const aliceSocket = await connectSocket(clientToken);
    const bobSocket = await connectSocket(lawyerToken);

    const invitePromise = waitForEvent(bobSocket, 'call:invite');
    const inviteAck = await emitWithAck(aliceSocket, 'call:invite', {
      to: lawyerUser._id.toString(),
      callType: 'video',
      encryptedOffer: 'E2EE:v2:AAAA1111:BBBB2222:iv123:cipherOfferPayload',
      callerKeyFp: 'AAAA1111CCCC3333',
      callE2eePub: { kty: 'EC', crv: 'P-256', x: 'abc', y: 'def' },
      e2eeMediaCapable: true,
      e2eeVersion: 2,
      roomId: 'video_room_e2ee_1'
    });

    expect(inviteAck.ok).toBe(true);
    expect(inviteAck.roomId).toBe('video_room_e2ee_1');

    const incomingInvite = await invitePromise;
    expect(incomingInvite.encryptedOffer).toBe('E2EE:v2:AAAA1111:BBBB2222:iv123:cipherOfferPayload');
    expect(incomingInvite.offer).toBeNull();
    expect(incomingInvite.e2eeMediaCapable).toBe(true);
    expect(incomingInvite.e2eeVersion).toBe(2);

    const answerPromise = waitForEvent(aliceSocket, 'call:answer');
    const answerAck = await emitWithAck(bobSocket, 'call:answer', {
      to: clientUser._id.toString(),
      encryptedAnswer: 'E2EE:v2:BBBB2222:AAAA1111:iv456:cipherAnswerPayload',
      e2eeMediaActive: true,
      e2eeVersion: 2,
      roomId: 'video_room_e2ee_1'
    });

    expect(answerAck.ok).toBe(true);
    const incomingAnswer = await answerPromise;
    expect(incomingAnswer.encryptedAnswer).toBe('E2EE:v2:BBBB2222:AAAA1111:iv456:cipherAnswerPayload');
    expect(incomingAnswer.answer).toBeNull();
    expect(incomingAnswer.e2eeMediaActive).toBe(true);

    const icePromise = waitForEvent(bobSocket, 'call:ice');
    const iceAck = await emitWithAck(aliceSocket, 'call:ice', {
      to: lawyerUser._id.toString(),
      encryptedCandidate: 'E2EE:v2:AAAA1111:BBBB2222:iv789:cipherIcePayload',
      roomId: 'video_room_e2ee_1'
    });

    expect(iceAck.ok).toBe(true);
    const incomingIce = await icePromise;
    expect(incomingIce.encryptedCandidate).toBe('E2EE:v2:AAAA1111:BBBB2222:iv789:cipherIcePayload');
    expect(incomingIce.candidate).toBeNull();

    const endAck = await emitWithAck(aliceSocket, 'call:end', {
      to: lawyerUser._id.toString(),
      roomId: 'video_room_e2ee_1',
      status: 'completed'
    });
    expect(endAck.ok).toBe(true);
  });
});
