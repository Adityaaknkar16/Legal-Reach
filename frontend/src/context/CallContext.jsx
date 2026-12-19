import React, {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';
import Peer from 'simple-peer/simplepeer.min.js';
import { getSocket, initSocket } from '../utils/socket';
import {
  createRingtonePlayer,
  formatMediaError,
  getIceConfig
} from '../utils/webrtc';
import {
  ensureE2eeIdentity,
  getPeerE2eePublicKey
} from '../utils/cryptoUtils';
import {
  attachSenderFrameEncryption,
  computeCallSafetyCode,
  createMediaE2eeController,
  decryptCallSignal,
  deriveCallSessionKeys,
  encryptCallSignal,
  generateEphemeralCallKeyPair,
  preferVp8CodecSdp,
  supportsInsertableStreams,
  wirePeerFrameTransforms
} from '../utils/callE2ee';
import { showDesktopNotification } from '../utils/browserNotifications';
import { useToast } from './useToast';
import {
  CALL_RING_TIMEOUT_MS,
  callReducer,
  createInitialCallState,
  isCallActive
} from '../state';
import IncomingCallModal from '../components/call/IncomingCallModal';
import ActiveCallModal from '../components/call/ActiveCallModal';
import { CallContext } from './useCall';

const PeerCtor =
  Peer?.default || Peer || (typeof window !== 'undefined' ? window.SimplePeer : null);

const RING_TIMEOUT_SEC = Math.round(CALL_RING_TIMEOUT_MS / 1000);

const getSessionCredentials = () => {
  try {
    const token = localStorage.getItem('token') || '';
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    return { token, myId: user?._id ? String(user._id) : '' };
  } catch {
    return { token: '', myId: '' };
  }
};

const INITIAL_CALL_STATE = {
  phase: 'idle', // idle | incoming | outgoing | connecting | connected | ended
  roomId: null,
  peerId: null,
  peerName: '',
  callType: 'video',
  isAudioOnly: false,
  isMuted: false,
  isCameraOff: false,
  connectionState: 'Idle',
  statusNotice: null,
  duration: 0,
  countdown: RING_TIMEOUT_SEC,
  remoteHasVideo: false,
  connectionQuality: 'good', // good | fair | poor
  isRingMuted: false,
  permissionRecovery: null, // { to, peerName, callType, isIncoming, message }
  e2eeActive: true,
  e2eeMediaEncrypted: false,
  safetyCode: ''
};

export const CallProvider = ({ children }) => {
  const toast = useToast();
  const [callState, setCallState] = useState(INITIAL_CALL_STATE);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [socketRefState, setSocketRefState] = useState(() => {
    const token = localStorage.getItem('token');
    return token ? getSocket() : null;
  });

  const phaseRef = useRef('idle');
  const machineRef = useRef(createInitialCallState());
  const sessionRef = useRef({
    roomId: null,
    peerId: null,
    peerName: '',
    callType: 'video',
    offer: null
  });
  const e2eeSessionRef = useRef({
    identity: null,
    peerHint: null,
    ephPair: null,
    peerEphPub: null,
    localSdp: '',
    remoteSdp: '',
    peerMediaCapable: false
  });
  const mediaE2eeCtrlRef = useRef(null);
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const incomingBufferRef = useRef(new Map());
  const localIceQueueRef = useRef([]);
  const inviteDispatchedRef = useRef(false);
  const calleeIceQueueRef = useRef([]);
  const answerDispatchedRef = useRef(false);
  const remoteAnswerAppliedRef = useRef(false);
  const ringTimeoutRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const durationIntervalRef = useRef(null);
  const statsIntervalRef = useRef(null);
  const ringtoneStopRef = useRef(null);
  const noticeTimerRef = useRef(null);

  const transitionCallMachine = useCallback((action) => {
    const next = callReducer(machineRef.current, action);
    machineRef.current = next;
    return next;
  }, []);

  useEffect(() => {
    phaseRef.current = callState.phase;
  }, [callState.phase]);

  const clearTimers = useCallback(() => {
    if (ringTimeoutRef.current) {
      window.clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
    if (countdownIntervalRef.current) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (durationIntervalRef.current) {
      window.clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
    if (statsIntervalRef.current) {
      window.clearInterval(statsIntervalRef.current);
      statsIntervalRef.current = null;
    }
    if (ringtoneStopRef.current) {
      ringtoneStopRef.current();
      ringtoneStopRef.current = null;
    }
  }, []);

  const stopMediaTracks = useCallback((stream) => {
    if (!stream) return;
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore track stop failure
      }
    });
  }, []);

  const destroyPeer = useCallback(() => {
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {
        // ignore destroy errors
      }
      peerRef.current = null;
    }
  }, []);

  const dismissNotice = useCallback(() => {
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    transitionCallMachine({ type: 'RESET' });
    setCallState(INITIAL_CALL_STATE);
  }, [transitionCallMachine]);

  const cleanupCall = useCallback(
    (noticeMessage = null, terminalEvent = 'HANGUP', permissionRecovery = null) => {
      clearTimers();
      destroyPeer();
      stopMediaTracks(localStreamRef.current);
      localStreamRef.current = null;
      remoteStreamRef.current = null;
      localIceQueueRef.current = [];
      calleeIceQueueRef.current = [];
      inviteDispatchedRef.current = false;
      answerDispatchedRef.current = false;
      remoteAnswerAppliedRef.current = false;
      mediaE2eeCtrlRef.current = null;

      if (sessionRef.current.roomId) {
        incomingBufferRef.current.delete(sessionRef.current.roomId);
      }

      const prevPeerName = sessionRef.current.peerName;
      sessionRef.current = {
        roomId: null,
        peerId: null,
        peerName: '',
        callType: 'video',
        offer: null
      };
      e2eeSessionRef.current = {
        identity: null,
        peerHint: null,
        ephPair: null,
        peerEphPub: null,
        localSdp: '',
        remoteSdp: '',
        peerMediaCapable: false
      };

      setLocalStream(null);
      setRemoteStream(null);

      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }

      if (permissionRecovery) {
        transitionCallMachine({ type: 'ERROR' });
        setCallState({
          ...INITIAL_CALL_STATE,
          phase: 'ended',
          peerId: permissionRecovery.to || null,
          peerName: permissionRecovery.peerName || prevPeerName,
          callType: permissionRecovery.callType || 'video',
          connectionState: 'Permission Needed',
          statusNotice: permissionRecovery.message,
          permissionRecovery
        });
        return;
      }

      if (noticeMessage) {
        transitionCallMachine({ type: terminalEvent || 'HANGUP' });
        setCallState({
          ...INITIAL_CALL_STATE,
          phase: 'ended',
          peerName: prevPeerName,
          connectionState: 'Ended',
          statusNotice: noticeMessage
        });
        noticeTimerRef.current = window.setTimeout(() => {
          transitionCallMachine({ type: 'RESET' });
          setCallState((curr) => (curr.phase === 'ended' && !curr.permissionRecovery ? INITIAL_CALL_STATE : curr));
        }, 4000);
      } else {
        transitionCallMachine({ type: 'RESET' });
        setCallState(INITIAL_CALL_STATE);
      }
    },
    [clearTimers, destroyPeer, stopMediaTracks, transitionCallMachine]
  );

  const wirePeerMediaAndLifecycle = useCallback(
    (peer, activeRoomId) => {
      peer.on('stream', (incomingStream) => {
        if (sessionRef.current.roomId !== activeRoomId) return;
        remoteStreamRef.current = incomingStream;
        setRemoteStream(incomingStream);

        const hasLiveVideo = incomingStream
          .getVideoTracks()
          .some((t) => t.readyState === 'live' && t.enabled);

        setCallState((prev) => ({
          ...prev,
          phase: 'connected',
          connectionState: 'Connected',
          remoteHasVideo: hasLiveVideo
        }));

        if (ringTimeoutRef.current) {
          window.clearTimeout(ringTimeoutRef.current);
          ringTimeoutRef.current = null;
        }
        if (ringtoneStopRef.current) {
          ringtoneStopRef.current();
          ringtoneStopRef.current = null;
        }

        if (!durationIntervalRef.current) {
          durationIntervalRef.current = window.setInterval(() => {
            setCallState((prev) => ({ ...prev, duration: prev.duration + 1 }));
          }, 1000);
        }

        if (!statsIntervalRef.current && peer._pc) {
          statsIntervalRef.current = window.setInterval(async () => {
            try {
              if (!peer._pc || peer._pc.connectionState === 'closed') return;
              const stats = await peer._pc.getStats();
              let rttMs = null;
              let packetsLost = 0;
              stats.forEach((report) => {
                if (report.type === 'candidate-pair' && report.nominated && report.currentRoundTripTime !== undefined) {
                  rttMs = Math.round(report.currentRoundTripTime * 1000);
                }
                if (report.type === 'inbound-rtp' && typeof report.packetsLost === 'number') {
                  packetsLost += report.packetsLost;
                }
              });
              const quality =
                rttMs === null
                  ? 'good'
                  : rttMs > 450 || packetsLost > 40
                    ? 'poor'
                    : rttMs > 180 || packetsLost > 10
                      ? 'fair'
                      : 'good';
              setCallState((prev) =>
                prev.connectionQuality === quality ? prev : { ...prev, connectionQuality: quality }
              );
            } catch {
              // ignore unsupported stats error
            }
          }, 2500);
        }

        incomingStream.getVideoTracks().forEach((track) => {
          track.onmute = () =>
            setCallState((prev) => ({ ...prev, remoteHasVideo: false }));
          track.onunmute = () =>
            setCallState((prev) => ({ ...prev, remoteHasVideo: true }));
          track.onended = () =>
            setCallState((prev) => ({ ...prev, remoteHasVideo: false }));
        });
      });

      peer.on('track', (track, stream) => {
        if (sessionRef.current.roomId !== activeRoomId) return;
        remoteStreamRef.current = stream;
        setRemoteStream(new MediaStream(stream.getTracks()));
        if (track.kind === 'video') {
          setCallState((prev) => ({ ...prev, remoteHasVideo: true }));
        }
      });

      peer.on('connect', () => {
        if (sessionRef.current.roomId !== activeRoomId) return;
        transitionCallMachine({ type: 'CONNECTED' });
        setCallState((prev) => ({
          ...prev,
          phase: 'connected',
          connectionState: 'Connected'
        }));
      });

      peer.on('iceStateChange', (iceState) => {
        if (sessionRef.current.roomId !== activeRoomId) return;
        if (iceState === 'disconnected') {
          transitionCallMachine({ type: 'ICE_DISCONNECTED' });
          setCallState((prev) => ({ ...prev, connectionState: 'Reconnecting...' }));
        } else if (iceState === 'connected' || iceState === 'completed') {
          transitionCallMachine({ type: 'ICE_RESTORED' });
          setCallState((prev) => ({ ...prev, connectionState: 'Connected' }));
        } else if (iceState === 'failed') {
          const activeSocket = getSocket();
          if (activeSocket && sessionRef.current.peerId) {
            activeSocket.emit('call:end', {
              to: sessionRef.current.peerId,
              roomId: activeRoomId,
              status: phaseRef.current === 'connected' ? 'completed' : 'missed'
            });
          }
          cleanupCall('Connection lost due to network failure.');
        }
      });

      peer.on('close', () => {
        if (sessionRef.current.roomId === activeRoomId && phaseRef.current !== 'idle') {
          cleanupCall('Call ended.');
        }
      });

      peer.on('error', (err) => {
        if (sessionRef.current.roomId === activeRoomId && phaseRef.current !== 'idle') {
          const activeSocket = getSocket();
          if (activeSocket && sessionRef.current.peerId) {
            activeSocket.emit('call:end', {
              to: sessionRef.current.peerId,
              roomId: activeRoomId,
              status: phaseRef.current === 'connected' ? 'completed' : 'missed'
            });
          }
          cleanupCall(err?.message ? `Call error: ${err.message}` : 'Call connection interrupted.');
        }
      });
    },
    [cleanupCall, transitionCallMachine]
  );

  const emitEncryptedIce = useCallback(async ({ activeSocket, to, candidateSignal, roomId }) => {
    const { myId, token } = getSessionCredentials();
    const peerHint = e2eeSessionRef.current.peerHint;
    const encryptedCandidate = myId
      ? await encryptCallSignal(myId, to, { candidate: candidateSignal }, roomId, peerHint, token)
      : null;

    activeSocket.emit('call:ice', {
      to: String(to),
      ...(encryptedCandidate ? { encryptedCandidate } : { candidate: candidateSignal }),
      roomId
    });
  }, []);

  const startCall = useCallback(
    async ({ to, peerName, callType = 'video', customRoomId = null }) => {
      if (!to) return { ok: false, error: 'Missing recipient' };
      if (isCallActive(machineRef.current.status) || (phaseRef.current !== 'idle' && phaseRef.current !== 'ended')) {
        toast?.addToast({
          title: 'Call already active',
          body: 'End the current call before starting a new one.',
          variant: 'info'
        });
        return { ok: false, error: 'Already in an active call' };
      }

      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }

      const activeSocket = getSocket() || initSocket();
      if (!activeSocket || !activeSocket.connected) {
        cleanupCall('Cannot start call while offline or reconnecting.');
        return { ok: false, error: 'Socket disconnected' };
      }

      transitionCallMachine({ type: 'START_CALL' });
      const normalizedType = callType === 'audio' ? 'audio' : 'video';
      const { myId, token } = getSessionCredentials();
      const roomId = customRoomId || `${normalizedType}_${myId || 'me'}_${to}_${Date.now()}`;
      const localMediaCapable = supportsInsertableStreams();

      let stream;
      let identity = null;
      let peerEntry = null;
      let ephPair = null;
      try {
        const [mediaStream, idRecord, fetchedPeer, generatedEph] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            audio: true,
            video: normalizedType === 'video'
          }),
          myId ? ensureE2eeIdentity(myId, token).catch(() => null) : Promise.resolve(null),
          myId ? getPeerE2eePublicKey(myId, String(to), null, token, { forceRefresh: true }).catch(() => null) : Promise.resolve(null),
          generateEphemeralCallKeyPair().catch(() => null)
        ]);
        stream = mediaStream;
        identity = idRecord;
        peerEntry = fetchedPeer;
        ephPair = generatedEph;
      } catch (err) {
        const msg = formatMediaError(err, normalizedType);
        const isPermDenied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' || err?.name === 'NotFoundError';
        cleanupCall(
          msg,
          'ERROR',
          isPermDenied && normalizedType === 'video'
            ? { to: String(to), peerName: peerName || 'Consultation Peer', callType: normalizedType, isIncoming: false, message: msg }
            : null
        );
        return { ok: false, error: err?.message };
      }

      if (!getSocket()?.connected) {
        stopMediaTracks(stream);
        cleanupCall('Connection lost while preparing call.');
        return { ok: false, error: 'Socket disconnected' };
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      inviteDispatchedRef.current = false;
      remoteAnswerAppliedRef.current = false;
      localIceQueueRef.current = [];
      sessionRef.current = {
        roomId,
        peerId: String(to),
        peerName: peerName || 'Consultation Peer',
        callType: normalizedType,
        offer: null
      };
      e2eeSessionRef.current = {
        identity,
        peerHint: peerEntry?.jwk ? { e2eePublicKey: peerEntry.jwk } : null,
        ephPair,
        peerEphPub: null,
        localSdp: '',
        remoteSdp: '',
        peerMediaCapable: false
      };

      const controller = createMediaE2eeController();
      mediaE2eeCtrlRef.current = controller;

      setCallState({
        ...INITIAL_CALL_STATE,
        phase: 'outgoing',
        roomId,
        peerId: String(to),
        peerName: peerName || 'Consultation Peer',
        callType: normalizedType,
        isAudioOnly: normalizedType === 'audio',
        isCameraOff: normalizedType === 'audio',
        connectionState: 'Calling...',
        e2eeActive: Boolean(identity || ephPair),
        e2eeMediaEncrypted: false,
        safetyCode: ''
      });

      const peer = new PeerCtor({
        initiator: true,
        trickle: true,
        stream,
        config: {
          ...getIceConfig(),
          ...(localMediaCapable ? { encodedInsertableStreams: true } : {})
        },
        ...(localMediaCapable ? { sdpTransform: preferVp8CodecSdp } : {})
      });
      peerRef.current = peer;
      if (localMediaCapable) {
        wirePeerFrameTransforms(peer, controller);
      }
      wirePeerMediaAndLifecycle(peer, roomId);

      peer.on('signal', async (signalData) => {
        if (sessionRef.current.roomId !== roomId) return;

        if (signalData.type === 'offer') {
          e2eeSessionRef.current.localSdp = signalData.sdp || '';

          const encryptedOffer = myId && e2eeSessionRef.current.peerHint
            ? await encryptCallSignal(
                myId,
                String(to),
                { offer: signalData, e2eeMediaCapable: localMediaCapable },
                roomId,
                e2eeSessionRef.current.peerHint,
                token
              )
            : null;

          if (sessionRef.current.roomId !== roomId) return;

          activeSocket.emit(
            'call:invite',
            {
              to: String(to),
              callType: normalizedType,
              ...(encryptedOffer ? { encryptedOffer } : { offer: signalData }),
              callerIdentityPub: identity?.publicJwk ? JSON.stringify(identity.publicJwk) : null,
              callerKeyFp: identity?.activeFingerprint || null,
              callE2eePub: ephPair?.publicJwk || null,
              e2eeMediaCapable: localMediaCapable,
              e2eeVersion: encryptedOffer ? 2 : 1,
              roomId
            },
            async (ack) => {
              if (sessionRef.current.roomId !== roomId) return;
              if (!ack?.ok) {
                if (ack?.reason === 'busy') {
                  cleanupCall(`${peerName || 'User'} is busy on another call.`, 'BUSY');
                } else if (ack?.reason === 'offline') {
                  cleanupCall(`${peerName || 'User'} is currently offline.`, 'ERROR');
                } else {
                  cleanupCall(ack?.error || 'Could not reach recipient.', 'ERROR');
                }
                return;
              }
              transitionCallMachine({ type: 'PEER_RINGING' });
              inviteDispatchedRef.current = true;
              const buffered = [...localIceQueueRef.current];
              localIceQueueRef.current = [];
              for (const candidateSignal of buffered) {
                await emitEncryptedIce({
                  activeSocket,
                  to: String(to),
                  candidateSignal,
                  roomId
                });
              }
            }
          );
        } else if (signalData.candidate) {
          if (!inviteDispatchedRef.current) {
            localIceQueueRef.current.push(signalData);
          } else {
            await emitEncryptedIce({
              activeSocket,
              to: String(to),
              candidateSignal: signalData,
              roomId
            });
          }
        }
      });

      ringTimeoutRef.current = window.setTimeout(() => {
        if (phaseRef.current === 'outgoing' && sessionRef.current.roomId === roomId) {
          activeSocket.emit('call:end', { to: String(to), roomId, status: 'missed' });
          cleanupCall('No answer.', 'TIMEOUT');
        }
      }, (RING_TIMEOUT_SEC + 2) * 1000);

      return { ok: true, roomId };
    },
    [cleanupCall, emitEncryptedIce, stopMediaTracks, toast, transitionCallMachine, wirePeerMediaAndLifecycle]
  );

  const acceptIncomingCall = useCallback(async (overrideAudioOnly = false) => {
    const incoming = { ...sessionRef.current };
    const e2eeInfo = { ...e2eeSessionRef.current };
    if (phaseRef.current !== 'incoming' || !incoming.roomId || !incoming.offer) return;

    const targetCallType = overrideAudioOnly ? 'audio' : incoming.callType;
    clearTimers();
    const activeSocket = getSocket();
    if (!activeSocket) {
      cleanupCall('Connection lost before answering.');
      return;
    }

    const { myId, token } = getSessionCredentials();
    const localMediaCapable = supportsInsertableStreams();

    let stream;
    let identity = null;
    let ephPair = null;
    let usedAudioFallback = targetCallType === 'audio';
    try {
      const [mediaStream, idRecord, generatedEph] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: true,
          video: targetCallType === 'video'
        }),
        myId ? ensureE2eeIdentity(myId, token).catch(() => null) : Promise.resolve(null),
        generateEphemeralCallKeyPair().catch(() => null)
      ]);
      stream = mediaStream;
      identity = idRecord;
      ephPair = generatedEph;
    } catch (err) {
      if (!overrideAudioOnly && targetCallType === 'video') {
        try {
          const audioFallback = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          stream = audioFallback;
          usedAudioFallback = true;
          const [idRec, eph] = await Promise.all([
            myId ? ensureE2eeIdentity(myId, token).catch(() => null) : Promise.resolve(null),
            generateEphemeralCallKeyPair().catch(() => null)
          ]);
          identity = idRec;
          ephPair = eph;
          toast?.addToast({
            title: 'Switched to audio-only',
            body: 'Camera blocked or unavailable — answered with audio.',
            variant: 'info'
          });
        } catch {
          activeSocket.emit('call:reject', {
            to: incoming.peerId,
            roomId: incoming.roomId,
            reason: 'declined'
          });
          cleanupCall(formatMediaError(err, targetCallType), 'ERROR');
          return;
        }
      } else {
        activeSocket.emit('call:reject', {
          to: incoming.peerId,
          roomId: incoming.roomId,
          reason: 'declined'
        });
        cleanupCall(formatMediaError(err, targetCallType), 'ERROR');
        return;
      }
    }

    if (sessionRef.current.roomId !== incoming.roomId || !getSocket()?.connected) {
      stopMediaTracks(stream);
      return;
    }

    transitionCallMachine({ type: 'ACCEPT' });

    const myPrivKey = identity?.keysByFp?.[identity.activeFingerprint]?.privateKey || null;
    const sessionKeys = await deriveCallSessionKeys({
      myEphPriv: ephPair?.privateKey || null,
      peerEphPubJwk: e2eeInfo.peerEphPub || null,
      myIdentityPriv: myPrivKey,
      peerIdentityPubJwk: e2eeInfo.peerHint?.e2eePublicKey || null,
      roomId: incoming.roomId
    }).catch(() => null);

    if (sessionRef.current.roomId !== incoming.roomId) {
      stopMediaTracks(stream);
      return;
    }

    const e2eeMediaActive = Boolean(
      e2eeInfo.peerMediaCapable && localMediaCapable && sessionKeys?.mediaKey
    );

    const controller = createMediaE2eeController();
    controller.mediaKey = sessionKeys?.mediaKey || null;
    controller.active = e2eeMediaActive;
    mediaE2eeCtrlRef.current = controller;

    answerDispatchedRef.current = false;
    calleeIceQueueRef.current = [];
    localStreamRef.current = stream;
    setLocalStream(stream);
    setCallState((prev) => ({
      ...prev,
      phase: 'connecting',
      isAudioOnly: usedAudioFallback,
      isCameraOff: usedAudioFallback,
      connectionState: 'Connecting...',
      e2eeActive: Boolean(identity || ephPair),
      e2eeMediaEncrypted: e2eeMediaActive
    }));

    const peer = new PeerCtor({
      initiator: false,
      trickle: true,
      stream,
      config: {
        ...getIceConfig(),
        ...(e2eeMediaActive ? { encodedInsertableStreams: true } : {})
      },
      ...(e2eeMediaActive ? { sdpTransform: preferVp8CodecSdp } : {})
    });
    peerRef.current = peer;
    if (e2eeMediaActive) {
      wirePeerFrameTransforms(peer, controller);
    }
    wirePeerMediaAndLifecycle(peer, incoming.roomId);

    peer.on('signal', async (signalData) => {
      if (sessionRef.current.roomId !== incoming.roomId) return;

      if (signalData.type === 'answer') {
        const safetyCode = await computeCallSafetyCode({
          localSdp: signalData.sdp || '',
          remoteSdp: e2eeInfo.remoteSdp || incoming.offer?.sdp || '',
          sasBytes: sessionKeys?.sasBytes || null,
          roomId: incoming.roomId
        }).catch(() => '');

        setCallState((prev) => ({
          ...prev,
          e2eeActive: Boolean(e2eeInfo.peerHint || e2eeInfo.peerEphPub),
          e2eeMediaEncrypted: e2eeMediaActive,
          safetyCode
        }));

        const encryptedAnswer = myId && e2eeInfo.peerHint
          ? await encryptCallSignal(
              myId,
              incoming.peerId,
              { answer: signalData, e2eeMediaActive },
              incoming.roomId,
              e2eeInfo.peerHint,
              token
            )
          : null;

        if (sessionRef.current.roomId !== incoming.roomId) return;

        activeSocket.emit('call:answer', {
          to: incoming.peerId,
          ...(encryptedAnswer ? { encryptedAnswer } : { answer: signalData }),
          calleeIdentityPub: identity?.publicJwk ? JSON.stringify(identity.publicJwk) : null,
          calleeKeyFp: identity?.activeFingerprint || null,
          callE2eePub: ephPair?.publicJwk || null,
          e2eeMediaActive,
          e2eeVersion: encryptedAnswer ? 2 : 1,
          roomId: incoming.roomId
        });

        answerDispatchedRef.current = true;
        const bufferedOutIce = [...calleeIceQueueRef.current];
        calleeIceQueueRef.current = [];
        for (const candidateSignal of bufferedOutIce) {
          await emitEncryptedIce({
            activeSocket,
            to: incoming.peerId,
            candidateSignal,
            roomId: incoming.roomId
          });
        }
      } else if (signalData.candidate) {
        if (!answerDispatchedRef.current) {
          calleeIceQueueRef.current.push(signalData);
        } else {
          await emitEncryptedIce({
            activeSocket,
            to: incoming.peerId,
            candidateSignal: signalData,
            roomId: incoming.roomId
          });
        }
      }
    });

    peer.signal(incoming.offer);

    const bufferedIce = incomingBufferRef.current.get(incoming.roomId) || [];
    incomingBufferRef.current.delete(incoming.roomId);
    for (const item of bufferedIce) {
      try {
        let resolvedCandidate = item?.candidate || null;
        if (item?.encryptedCandidate && myId) {
          const dec = await decryptCallSignal(
            item.encryptedCandidate,
            myId,
            incoming.peerId,
            incoming.roomId,
            e2eeInfo.peerHint,
            token
          );
          if (dec?.candidate) resolvedCandidate = dec.candidate;
        }
        if (resolvedCandidate && peerRef.current === peer) {
          peer.signal(resolvedCandidate);
        }
      } catch {
        // ignore stale ICE
      }
    }
  }, [clearTimers, cleanupCall, emitEncryptedIce, stopMediaTracks, toast, transitionCallMachine, wirePeerMediaAndLifecycle]);

  const toggleRingtoneMute = useCallback(() => {
    setCallState((prev) => {
      const nextMuted = !prev.isRingMuted;
      if (nextMuted && ringtoneStopRef.current) {
        ringtoneStopRef.current();
        ringtoneStopRef.current = null;
      } else if (!nextMuted && !ringtoneStopRef.current && phaseRef.current === 'incoming') {
        ringtoneStopRef.current = createRingtonePlayer();
      }
      return { ...prev, isRingMuted: nextMuted };
    });
  }, []);

  const declineIncomingCall = useCallback(() => {
    const { peerId, roomId } = sessionRef.current;
    const activeSocket = getSocket();
    if (activeSocket && peerId && roomId) {
      activeSocket.emit('call:reject', { to: peerId, roomId, reason: 'declined' });
    }
    cleanupCall(null, 'DECLINE');
  }, [cleanupCall]);

  const endCall = useCallback(() => {
    const { peerId, roomId } = sessionRef.current;
    const activeSocket = getSocket();
    if (phaseRef.current === 'incoming') {
      declineIncomingCall();
      return;
    }
    if (activeSocket && peerId && roomId) {
      const endStatus = phaseRef.current === 'connected' ? 'completed' : 'missed';
      activeSocket.emit('call:end', { to: peerId, roomId, status: endStatus });
    }
    cleanupCall(null, 'HANGUP');
  }, [cleanupCall, declineIncomingCall]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setCallState((prev) => {
      const nextMuted = !prev.isMuted;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
      toast?.addToast({
        title: nextMuted ? 'Mic off' : 'Mic on',
        variant: 'info',
        durationMs: 2200
      });
      return { ...prev, isMuted: nextMuted };
    });
  }, [toast]);

  const enableCameraTrack = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return false;

    const existingVideo = stream.getVideoTracks();
    if (existingVideo.length > 0) {
      existingVideo.forEach((track) => {
        track.enabled = true;
      });
      setCallState((prev) => ({ ...prev, isCameraOff: false, isAudioOnly: false }));
      return true;
    }

    try {
      const camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      const videoTrack = camStream.getVideoTracks()[0];
      if (!videoTrack) return false;
      stream.addTrack(videoTrack);
      setLocalStream(new MediaStream(stream.getTracks()));
      if (peerRef.current) {
        peerRef.current.addTrack(videoTrack, stream);
        if (mediaE2eeCtrlRef.current?.active && peerRef.current._pc) {
          peerRef.current._pc.getSenders().forEach((sender) => {
            attachSenderFrameEncryption(sender, mediaE2eeCtrlRef.current);
          });
        }
      }
      setCallState((prev) => ({
        ...prev,
        callType: 'video',
        isCameraOff: false,
        isAudioOnly: false
      }));
      return true;
    } catch (err) {
      setCallState((prev) => ({ ...prev, statusNotice: formatMediaError(err, 'video') }));
      return false;
    }
  }, []);

  const toggleCamera = useCallback(async () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const existingVideo = stream.getVideoTracks();
    if (existingVideo.length === 0) {
      await enableCameraTrack();
      return;
    }
    setCallState((prev) => {
      const nextOff = !prev.isCameraOff;
      existingVideo.forEach((track) => {
        track.enabled = !nextOff;
      });
      return { ...prev, isCameraOff: nextOff };
    });
  }, [enableCameraTrack]);

  const toggleAudioOnly = useCallback(async () => {
    if (callState.isAudioOnly) {
      await enableCameraTrack();
      return;
    }
    const stream = localStreamRef.current;
    if (stream) {
      stream.getVideoTracks().forEach((track) => {
        track.enabled = false;
      });
    }
    setCallState((prev) => ({ ...prev, isAudioOnly: true, isCameraOff: true }));
  }, [callState.isAudioOnly, enableCameraTrack]);

  // Keep socket & E2EE identity keypair synced whenever login/logout/reconnect creates or drops singleton
  useEffect(() => {
    const syncSocket = () => {
      const { token, myId } = getSessionCredentials();
      const next = token ? getSocket() : null;
      if (!next && phaseRef.current !== 'idle') {
        cleanupCall(null);
      }
      if (token && myId) {
        ensureE2eeIdentity(myId, token).catch(() => {});
      }
      setSocketRefState(next);
    };
    syncSocket();
    window.addEventListener('lr:socket-changed', syncSocket);
    window.addEventListener('storage', syncSocket);
    return () => {
      window.removeEventListener('lr:socket-changed', syncSocket);
      window.removeEventListener('storage', syncSocket);
    };
  }, [cleanupCall]);

  // Bind WebRTC signaling listeners on active socket
  useEffect(() => {
    const socket = socketRefState;
    if (!socket) return undefined;

    const onCallInvite = async (data) => {
      const {
        from,
        callerName,
        callType,
        offer,
        encryptedOffer,
        callerIdentityPub,
        callE2eePub,
        e2eeMediaCapable,
        roomId
      } = data || {};
      if (!from || !roomId || (!offer && !encryptedOffer)) return;

      if (phaseRef.current !== 'idle' && phaseRef.current !== 'ended') {
        socket.emit('call:busy', { to: String(from), roomId });
        return;
      }

      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      clearTimers();

      // Reserve roomId immediately so incoming trickle ICE while decrypting gets buffered cleanly
      sessionRef.current = {
        roomId,
        peerId: String(from),
        peerName: callerName || 'LegalReach User',
        callType: callType === 'audio' ? 'audio' : 'video',
        offer: null
      };

      const { myId, token } = getSessionCredentials();
      let peerEntry = myId
        ? await getPeerE2eePublicKey(myId, String(from), null, token, { forceRefresh: true }).catch(() => null)
        : null;
      if (!peerEntry && callerIdentityPub) {
        peerEntry = await getPeerE2eePublicKey(
          myId,
          String(from),
          { e2eePublicKey: callerIdentityPub },
          token
        ).catch(() => null);
      }
      const peerHint = peerEntry?.jwk
        ? { e2eePublicKey: peerEntry.jwk }
        : callerIdentityPub
          ? { e2eePublicKey: callerIdentityPub }
          : null;

      let resolvedOffer = offer;
      let resolvedMediaCapable = Boolean(e2eeMediaCapable);
      if (encryptedOffer && myId) {
        const decrypted = await decryptCallSignal(
          encryptedOffer,
          myId,
          String(from),
          roomId,
          peerHint,
          token
        );
        if (decrypted?.offer) {
          resolvedOffer = decrypted.offer;
          if (decrypted.e2eeMediaCapable !== undefined) {
            resolvedMediaCapable = Boolean(decrypted.e2eeMediaCapable);
          }
        }
      }

      if (sessionRef.current.roomId !== roomId || !resolvedOffer) {
        if (sessionRef.current.roomId === roomId) {
          cleanupCall('Failed to verify encrypted call invitation.');
        }
        return;
      }

      sessionRef.current.offer = resolvedOffer;
      e2eeSessionRef.current = {
        identity: null,
        peerHint,
        ephPair: null,
        peerEphPub: callE2eePub || null,
        localSdp: '',
        remoteSdp: resolvedOffer?.sdp || '',
        peerMediaCapable: resolvedMediaCapable
      };

      transitionCallMachine({ type: 'INCOMING_INVITE' });
      setCallState({
        ...INITIAL_CALL_STATE,
        phase: 'incoming',
        roomId,
        peerId: String(from),
        peerName: callerName || 'LegalReach User',
        callType: callType === 'audio' ? 'audio' : 'video',
        isAudioOnly: callType === 'audio',
        isRingMuted: false,
        connectionState: 'Incoming call',
        countdown: RING_TIMEOUT_SEC,
        e2eeActive: Boolean(encryptedOffer || callE2eePub),
        e2eeMediaEncrypted: Boolean(resolvedMediaCapable && supportsInsertableStreams()),
        safetyCode: ''
      });

      ringtoneStopRef.current = createRingtonePlayer();
      showDesktopNotification(
        `Incoming ${callType === 'audio' ? 'Voice' : 'Video'} Call`,
        {
          body: `${callerName || 'LegalReach User'} is calling you`,
          tag: `call-${roomId}`
        }
      );
      countdownIntervalRef.current = window.setInterval(() => {
        setCallState((prev) => ({
          ...prev,
          countdown: Math.max(0, prev.countdown - 1)
        }));
      }, 1000);

      ringTimeoutRef.current = window.setTimeout(() => {
        if (phaseRef.current === 'incoming' && sessionRef.current.roomId === roomId) {
          socket.emit('call:reject', { to: String(from), roomId, reason: 'missed' });
          cleanupCall('Missed call from ' + (callerName || 'peer') + '.', 'TIMEOUT');
        }
      }, RING_TIMEOUT_SEC * 1000);
    };

    const onCallAnswer = async (data) => {
      const {
        answer,
        encryptedAnswer,
        calleeIdentityPub,
        callE2eePub,
        e2eeMediaActive,
        roomId
      } = data || {};
      if ((!answer && !encryptedAnswer) || sessionRef.current.roomId !== roomId || !peerRef.current) {
        return;
      }

      const { myId, token } = getSessionCredentials();
      const peerId = sessionRef.current.peerId;
      let peerHint = e2eeSessionRef.current.peerHint;
      if (!peerHint && calleeIdentityPub) {
        peerHint = { e2eePublicKey: calleeIdentityPub };
        e2eeSessionRef.current.peerHint = peerHint;
      }

      let resolvedAnswer = answer;
      let resolvedMediaActive = Boolean(e2eeMediaActive);
      if (encryptedAnswer && myId) {
        const decrypted = await decryptCallSignal(
          encryptedAnswer,
          myId,
          peerId,
          roomId,
          peerHint,
          token
        );
        if (decrypted?.answer) {
          resolvedAnswer = decrypted.answer;
          if (decrypted.e2eeMediaActive !== undefined) {
            resolvedMediaActive = Boolean(decrypted.e2eeMediaActive);
          }
        }
      }

      if (sessionRef.current.roomId !== roomId || !peerRef.current || !resolvedAnswer) return;

      const identity = e2eeSessionRef.current.identity;
      const myPrivKey = identity?.keysByFp?.[identity.activeFingerprint]?.privateKey || null;
      const sessionKeys = await deriveCallSessionKeys({
        myEphPriv: e2eeSessionRef.current.ephPair?.privateKey || null,
        peerEphPubJwk: callE2eePub || null,
        myIdentityPriv: myPrivKey,
        peerIdentityPubJwk: peerHint?.e2eePublicKey || null,
        roomId
      }).catch(() => null);

      const finalMediaE2ee = Boolean(
        resolvedMediaActive && supportsInsertableStreams() && sessionKeys?.mediaKey
      );
      if (mediaE2eeCtrlRef.current) {
        mediaE2eeCtrlRef.current.mediaKey = sessionKeys?.mediaKey || null;
        mediaE2eeCtrlRef.current.active = finalMediaE2ee;
      }

      const safetyCode = await computeCallSafetyCode({
        localSdp: e2eeSessionRef.current.localSdp || '',
        remoteSdp: resolvedAnswer?.sdp || '',
        sasBytes: sessionKeys?.sasBytes || null,
        roomId
      }).catch(() => '');

      if (sessionRef.current.roomId !== roomId || !peerRef.current) return;

      setCallState((prev) => ({
        ...prev,
        phase: 'connecting',
        connectionState: 'Connecting...',
        e2eeActive: Boolean(encryptedAnswer || callE2eePub || peerHint),
        e2eeMediaEncrypted: finalMediaE2ee,
        safetyCode
      }));

      try {
        peerRef.current.signal(resolvedAnswer);
        remoteAnswerAppliedRef.current = true;
      } catch {
        // ignore invalid SDP signal
      }

      const bufferedIce = incomingBufferRef.current.get(roomId) || [];
      incomingBufferRef.current.delete(roomId);
      for (const item of bufferedIce) {
        try {
          let resolvedCandidate = item?.candidate || null;
          if (item?.encryptedCandidate && myId) {
            const dec = await decryptCallSignal(
              item.encryptedCandidate,
              myId,
              peerId,
              roomId,
              peerHint,
              token
            );
            if (dec?.candidate) resolvedCandidate = dec.candidate;
          }
          if (resolvedCandidate && peerRef.current && sessionRef.current.roomId === roomId) {
            peerRef.current.signal(resolvedCandidate);
          }
        } catch {
          // ignore invalid buffered ICE
        }
      }
    };

    const onCallIce = async ({ candidate, encryptedCandidate, roomId }) => {
      if ((!candidate && !encryptedCandidate) || !roomId) return;
      const isOutgoingReady = phaseRef.current !== 'outgoing' || remoteAnswerAppliedRef.current;

      if (sessionRef.current.roomId === roomId && peerRef.current && isOutgoingReady) {
        try {
          let resolvedCandidate = candidate || null;
          if (encryptedCandidate) {
            const { myId, token } = getSessionCredentials();
            const dec = myId
              ? await decryptCallSignal(
                  encryptedCandidate,
                  myId,
                  sessionRef.current.peerId,
                  roomId,
                  e2eeSessionRef.current.peerHint,
                  token
                )
              : null;
            if (dec?.candidate) resolvedCandidate = dec.candidate;
          }
          if (resolvedCandidate && peerRef.current && sessionRef.current.roomId === roomId) {
            peerRef.current.signal(resolvedCandidate);
          }
        } catch {
          // ignore invalid ICE signal
        }
      } else {
        const list = incomingBufferRef.current.get(roomId) || [];
        list.push({ candidate, encryptedCandidate });
        incomingBufferRef.current.set(roomId, list);
      }
    };

    const onCallReject = ({ roomId, reason }) => {
      if (sessionRef.current.roomId !== roomId) return;
      const msg = reason === 'missed' ? 'No answer (missed call).' : 'Call declined.';
      cleanupCall(msg, reason === 'missed' ? 'TIMEOUT' : 'REJECTED');
    };

    const onCallBusy = ({ roomId }) => {
      if (sessionRef.current.roomId !== roomId) return;
      cleanupCall(`${sessionRef.current.peerName || 'Recipient'} is busy on another call.`, 'BUSY');
    };

    const onCallEnd = ({ roomId }) => {
      if (sessionRef.current.roomId !== roomId) return;
      cleanupCall(phaseRef.current === 'incoming' ? null : 'Call ended by peer.', 'PEER_ENDED');
    };

    socket.on('call:invite', onCallInvite);
    socket.on('call:answer', onCallAnswer);
    socket.on('call:ice', onCallIce);
    socket.on('call:reject', onCallReject);
    socket.on('call:busy', onCallBusy);
    socket.on('call:end', onCallEnd);

    return () => {
      socket.off('call:invite', onCallInvite);
      socket.off('call:answer', onCallAnswer);
      socket.off('call:ice', onCallIce);
      socket.off('call:reject', onCallReject);
      socket.off('call:busy', onCallBusy);
      socket.off('call:end', onCallEnd);
    };
  }, [socketRefState, clearTimers, cleanupCall, transitionCallMachine]);

  // Ctrl/Cmd + Shift + M shortcut to mute/unmute active call
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        if (isCallActive(machineRef.current.status) || phaseRef.current === 'connected' || phaseRef.current === 'connecting') {
          e.preventDefault();
          toggleMute();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleMute]);

  // Clean up camera/mic tracks and signal remote hangup on browser tab close
  useEffect(() => {
    const handleBeforeUnload = () => {
      const { peerId, roomId } = sessionRef.current;
      const activeSocket = getSocket();
      if (activeSocket && peerId && roomId && phaseRef.current !== 'idle') {
        activeSocket.emit('call:end', {
          to: peerId,
          roomId,
          status: phaseRef.current === 'connected' ? 'completed' : 'missed'
        });
      }
      stopMediaTracks(localStreamRef.current);
      destroyPeer();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      clearTimers();
      stopMediaTracks(localStreamRef.current);
      destroyPeer();
    };
  }, [clearTimers, destroyPeer, stopMediaTracks]);

  const retryAudioOnly = useCallback(() => {
    const rec = callState.permissionRecovery;
    if (!rec?.to) return;
    dismissNotice();
    startCall({ to: rec.to, peerName: rec.peerName, callType: 'audio' });
  }, [callState.permissionRecovery, dismissNotice, startCall]);

  const value = {
    callState,
    callMachineState: machineRef.current.status,
    localStream,
    remoteStream,
    startCall,
    acceptIncomingCall,
    declineIncomingCall,
    toggleRingtoneMute,
    endCall,
    toggleMute,
    toggleCamera,
    toggleAudioOnly,
    dismissNotice
  };

  return (
    <CallContext.Provider value={value}>
      {children}
      {callState.phase === 'incoming' && (
        <IncomingCallModal
          callerName={callState.peerName}
          callType={callState.callType}
          countdown={callState.countdown}
          isRingMuted={callState.isRingMuted}
          onToggleRingMute={toggleRingtoneMute}
          onAccept={() => acceptIncomingCall(false)}
          onDecline={declineIncomingCall}
        />
      )}
      {(callState.phase === 'outgoing' ||
        callState.phase === 'connecting' ||
        callState.phase === 'connected' ||
        callState.phase === 'ended') && (
        <ActiveCallModal
          callState={callState}
          localStream={localStream}
          remoteStream={remoteStream}
          onToggleMute={toggleMute}
          onToggleCamera={toggleCamera}
          onToggleAudioOnly={toggleAudioOnly}
          onRetryAudioOnly={retryAudioOnly}
          onEndCall={endCall}
          onDismiss={dismissNotice}
        />
      )}
    </CallContext.Provider>
  );
};

export default CallProvider;
