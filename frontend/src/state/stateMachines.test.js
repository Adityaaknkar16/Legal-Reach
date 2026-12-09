import {
  SOCKET_STATES,
  MAX_SOCKET_RETRIES,
  createInitialSocketState,
  socketReducer,
  getSocketBannerInfo
} from './socketMachine.js';
import {
  MESSAGE_STATES,
  createInitialMessageState,
  transitionMessageStatus,
  messageReducer,
  getMessageTickMeta
} from './messageMachine.js';
import {
  CALL_STATES,
  createInitialCallState,
  isCallActive,
  callReducer
} from './callMachine.js';

const assertEq = (actual, expected, msg) => {
  if (actual !== expected) {
    throw new Error(`${msg} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`);
  }
};

export function runStateMachineTests() {
  // 1. Socket machine tests
  let s = createInitialSocketState();
  assertEq(s.status, SOCKET_STATES.CONNECTING, 'initial socket status');
  assertEq(getSocketBannerInfo(s)?.text.includes('~40s'), true, 'cold-start banner displays ~40s note');

  s = socketReducer(s, { type: 'CONNECT_SUCCESS' });
  assertEq(s.status, SOCKET_STATES.ONLINE, 'connect transitions to online');
  assertEq(s.hasConnectedOnce, true, 'records initial connection');
  assertEq(getSocketBannerInfo(s), null, 'online hides banner');

  s = socketReducer(s, { type: 'DISCONNECT' });
  assertEq(s.status, SOCKET_STATES.RECONNECTING, 'disconnect transitions to reconnecting');
  assertEq(s.retries, 1, 'disconnect starts retry count at 1');

  for (let i = 2; i < MAX_SOCKET_RETRIES; i += 1) {
    s = socketReducer(s, { type: 'RECONNECT_ATTEMPT' });
    assertEq(s.status, SOCKET_STATES.RECONNECTING, `attempt ${i} stays reconnecting`);
  }
  s = socketReducer(s, { type: 'RECONNECT_ATTEMPT' });
  assertEq(s.status, SOCKET_STATES.OFFLINE, '5th failed retry enters offline state');

  // Impossible transition: cannot silently jump from offline to online without MANUAL_RETRY
  const blockedOnline = socketReducer(s, { type: 'CONNECT_SUCCESS' });
  assertEq(blockedOnline.status, SOCKET_STATES.OFFLINE, 'blocks direct CONNECT_SUCCESS from offline');
  assertEq(blockedOnline.blocked, true, 'marks impossible offline transition as blocked');

  s = socketReducer(s, { type: 'MANUAL_RETRY' });
  assertEq(s.status, SOCKET_STATES.CONNECTING, 'manual retry moves offline -> connecting');
  assertEq(s.retries, 0, 'manual retry resets retry counter');

  // 2. Message machine tests
  let m = createInitialMessageState(MESSAGE_STATES.DRAFT);
  m = messageReducer(m, { type: 'SUBMIT' });
  assertEq(m.status, MESSAGE_STATES.SENDING, 'draft -> sending');
  m = messageReducer(m, { type: 'ACK_SENT' });
  assertEq(m.status, MESSAGE_STATES.SENT, 'sending -> sent');
  m = messageReducer(m, { type: 'MARK_DELIVERED' });
  assertEq(m.status, MESSAGE_STATES.DELIVERED, 'sent -> delivered');
  m = messageReducer(m, { type: 'MARK_READ' });
  assertEq(m.status, MESSAGE_STATES.READ, 'delivered -> read');

  // Impossible backwards message transitions
  const blockedDowngrade = messageReducer(m, { type: 'MARK_DELIVERED' });
  assertEq(blockedDowngrade.status, MESSAGE_STATES.READ, 'blocks read -> delivered downgrade');
  assertEq(blockedDowngrade.blocked, true, 'flags read downgrade as blocked');
  assertEq(transitionMessageStatus(MESSAGE_STATES.DELIVERED, 'ACK_SENT'), MESSAGE_STATES.DELIVERED, 'blocks delivered -> sent');

  // Failed & retry path
  let mf = createInitialMessageState(MESSAGE_STATES.SENDING);
  mf = messageReducer(mf, { type: 'ACK_FAILED' });
  assertEq(mf.status, MESSAGE_STATES.FAILED, 'sending -> failed');
  assertEq(getMessageTickMeta(mf.status).label, 'Failed, tap to retry', 'failed tick metadata matches spec');
  mf = messageReducer(mf, { type: 'RETRY' });
  assertEq(mf.status, MESSAGE_STATES.SENDING, 'failed -> sending on retry');

  // 3. Call machine tests
  let c = createInitialCallState();
  assertEq(c.status, CALL_STATES.IDLE, 'initial call state idle');
  c = callReducer(c, { type: 'START_CALL' });
  assertEq(c.status, CALL_STATES.CALLING, 'idle -> calling');
  assertEq(isCallActive(c.status), true, 'calling is active');

  // Block second concurrent call while active
  const blockedSecondCall = callReducer(c, { type: 'START_CALL' });
  assertEq(blockedSecondCall.status, CALL_STATES.CALLING, 'blocks starting new call while calling');
  assertEq(blockedSecondCall.blocked, true, 'marks concurrent call start as blocked');

  c = callReducer(c, { type: 'PEER_RINGING' });
  assertEq(c.status, CALL_STATES.RINGING, 'calling -> ringing');
  c = callReducer(c, { type: 'CONNECTED' });
  assertEq(c.status, CALL_STATES.CONNECTED, 'ringing -> connected');
  c = callReducer(c, { type: 'ICE_DISCONNECTED' });
  assertEq(c.status, CALL_STATES.RECONNECTING, 'connected -> reconnecting');
  c = callReducer(c, { type: 'ICE_RESTORED' });
  assertEq(c.status, CALL_STATES.CONNECTED, 'reconnecting -> connected');
  c = callReducer(c, { type: 'HANGUP' });
  assertEq(c.status, CALL_STATES.ENDED, 'connected -> ended');
  assertEq(isCallActive(c.status), false, 'ended is not active');

  // Terminal recovery & error paths
  let noAns = callReducer(createInitialCallState(), { type: 'START_CALL' });
  noAns = callReducer(noAns, { type: 'TIMEOUT' });
  assertEq(noAns.status, CALL_STATES.NO_ANSWER, 'calling -> no-answer on 30s timeout');
  const blockedIdleConnect = callReducer(createInitialCallState(), { type: 'CONNECTED' });
  assertEq(blockedIdleConnect.status, CALL_STATES.IDLE, 'blocks idle -> connected');
  assertEq(blockedIdleConnect.blocked, true, 'marks idle -> connected blocked');

  return true;
}
