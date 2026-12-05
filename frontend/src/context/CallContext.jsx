import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';
import Peer from 'simple-peer/simplepeer.min.js';
import { getSocket, initSocket } from '../utils/socket';

const PeerCtor =
  Peer?.default || Peer || (typeof window !== 'undefined' ? window.SimplePeer : null);
import {
  createRingtonePlayer,
  formatMediaError,
  getIceConfig
} from '../utils/webrtc';
import { showDesktopNotification } from '../utils/browserNotifications';
import IncomingCallModal from '../components/call/IncomingCallModal';
import ActiveCallModal from '../components/call/ActiveCallModal';

const CallContext = createContext(null);

const RING_TIMEOUT_SEC = 30;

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
  remoteHasVideo: false
};

export const CallProvider = ({ children }) => {
  const [callState, setCallState] = useState(INITIAL_CALL_STATE);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [socketRefState, setSocketRefState] = useState(null);

  const phaseRef = useRef('idle');
  const sessionRef = useRef({
    roomId: null,
    peerId: null,
    peerName: '',
    callType: 'video',
    offer: null
  });
  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const incomingBufferRef = useRef(new Map());
  const localIceQueueRef = useRef([]);
  const inviteDispatchedRef = useRef(false);
  const ringTimeoutRef = useRef(null);
  const countdownIntervalRef = useRef(null);
  const durationIntervalRef = useRef(null);
  const ringtoneStopRef = useRef(null);
  const noticeTimerRef = useRef(null);

  phaseRef.current = callState.phase;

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
    setCallState(INITIAL_CALL_STATE);
  }, []);

  const cleanupCall = useCallback(
    (noticeMessage = null) => {
      clearTimers();
      destroyPeer();
      stopMediaTracks(localStreamRef.current);
      localStreamRef.current = null;
      remoteStreamRef.current = null;
      localIceQueueRef.current = [];
      inviteDispatchedRef.current = false;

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

      setLocalStream(null);
      setRemoteStream(null);

      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }

      if (noticeMessage) {
        setCallState({
          ...INITIAL_CALL_STATE,
          phase: 'ended',
          peerName: prevPeerName,
          connectionState: 'Ended',
          statusNotice: noticeMessage
        });
        noticeTimerRef.current = window.setTimeout(() => {
          setCallState((curr) => (curr.phase === 'ended' ? INITIAL_CALL_STATE : curr));
        }, 4000);
      } else {
        setCallState(INITIAL_CALL_STATE);
      }
    },
    [clearTimers, destroyPeer, stopMediaTracks]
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
        setCallState((prev) => ({
          ...prev,
          phase: 'connected',
          connectionState: 'Connected'
        }));
      });

      peer.on('iceStateChange', (iceState) => {
        if (sessionRef.current.roomId !== activeRoomId) return;
        if (iceState === 'disconnected') {
          setCallState((prev) => ({ ...prev, connectionState: 'Reconnecting...' }));
        } else if (iceState === 'connected' || iceState === 'completed') {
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
    [cleanupCall]
  );

  const startCall = useCallback(
    async ({ to, peerName, callType = 'video', customRoomId = null }) => {
      if (!to) return { ok: false, error: 'Missing recipient' };
      if (phaseRef.current !== 'idle' && phaseRef.current !== 'ended') {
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

      const normalizedType = callType === 'audio' ? 'audio' : 'video';
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      const roomId = customRoomId || `${normalizedType}_${user?._id || 'me'}_${to}_${Date.now()}`;

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: normalizedType === 'video'
        });
      } catch (err) {
        cleanupCall(formatMediaError(err, normalizedType));
        return { ok: false, error: err?.message };
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      inviteDispatchedRef.current = false;
      localIceQueueRef.current = [];
      sessionRef.current = {
        roomId,
        peerId: String(to),
        peerName: peerName || 'Consultation Peer',
        callType: normalizedType,
        offer: null
      };

      setCallState({
        ...INITIAL_CALL_STATE,
        phase: 'outgoing',
        roomId,
        peerId: String(to),
        peerName: peerName || 'Consultation Peer',
        callType: normalizedType,
        isAudioOnly: normalizedType === 'audio',
        isCameraOff: normalizedType === 'audio',
        connectionState: 'Calling...'
      });

      const peer = new PeerCtor({
        initiator: true,
        trickle: true,
        stream,
        config: getIceConfig()
      });
      peerRef.current = peer;
      wirePeerMediaAndLifecycle(peer, roomId);

      peer.on('signal', (signalData) => {
        if (sessionRef.current.roomId !== roomId) return;

        if (signalData.type === 'offer') {
          activeSocket.emit(
            'call:invite',
            {
              to: String(to),
              callType: normalizedType,
              offer: signalData,
              roomId
            },
            (ack) => {
              if (sessionRef.current.roomId !== roomId) return;
              if (!ack?.ok) {
                if (ack?.reason === 'busy') {
                  cleanupCall(`${peerName || 'User'} is busy on another call.`);
                } else if (ack?.reason === 'offline') {
                  cleanupCall(`${peerName || 'User'} is currently offline.`);
                } else {
                  cleanupCall(ack?.error || 'Could not reach recipient.');
                }
                return;
              }
              inviteDispatchedRef.current = true;
              const buffered = [...localIceQueueRef.current];
              localIceQueueRef.current = [];
              buffered.forEach((candidateSignal) => {
                activeSocket.emit('call:ice', {
                  to: String(to),
                  candidate: candidateSignal,
                  roomId
                });
              });
            }
          );
        } else if (signalData.candidate) {
          if (!inviteDispatchedRef.current) {
            localIceQueueRef.current.push(signalData);
          } else {
            activeSocket.emit('call:ice', {
              to: String(to),
              candidate: signalData,
              roomId
            });
          }
        }
      });

      ringTimeoutRef.current = window.setTimeout(() => {
        if (phaseRef.current === 'outgoing' && sessionRef.current.roomId === roomId) {
          activeSocket.emit('call:end', { to: String(to), roomId, status: 'missed' });
          cleanupCall('No answer.');
        }
      }, (RING_TIMEOUT_SEC + 2) * 1000);

      return { ok: true, roomId };
    },
    [cleanupCall, wirePeerMediaAndLifecycle]
  );

  const acceptIncomingCall = useCallback(async () => {
    const incoming = sessionRef.current;
    if (phaseRef.current !== 'incoming' || !incoming.roomId || !incoming.offer) return;

    clearTimers();
    const activeSocket = getSocket();
    if (!activeSocket) {
      cleanupCall('Connection lost before answering.');
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: incoming.callType === 'video'
      });
    } catch (err) {
      activeSocket.emit('call:reject', {
        to: incoming.peerId,
        roomId: incoming.roomId,
        reason: 'declined'
      });
      cleanupCall(formatMediaError(err, incoming.callType));
      return;
    }

    localStreamRef.current = stream;
    setLocalStream(stream);
    setCallState((prev) => ({
      ...prev,
      phase: 'connecting',
      connectionState: 'Connecting...'
    }));

    const peer = new PeerCtor({
      initiator: false,
      trickle: true,
      stream,
      config: getIceConfig()
    });
    peerRef.current = peer;
    wirePeerMediaAndLifecycle(peer, incoming.roomId);

    peer.on('signal', (signalData) => {
      if (sessionRef.current.roomId !== incoming.roomId) return;
      if (signalData.type === 'answer') {
        activeSocket.emit('call:answer', {
          to: incoming.peerId,
          answer: signalData,
          roomId: incoming.roomId
        });
      } else if (signalData.candidate) {
        activeSocket.emit('call:ice', {
          to: incoming.peerId,
          candidate: signalData,
          roomId: incoming.roomId
        });
      }
    });

    peer.signal(incoming.offer);

    const bufferedIce = incomingBufferRef.current.get(incoming.roomId) || [];
    incomingBufferRef.current.delete(incoming.roomId);
    bufferedIce.forEach((candidate) => {
      try {
        peer.signal(candidate);
      } catch {
        // ignore stale ICE
      }
    });
  }, [clearTimers, cleanupCall, wirePeerMediaAndLifecycle]);

  const declineIncomingCall = useCallback(() => {
    const { peerId, roomId } = sessionRef.current;
    const activeSocket = getSocket();
    if (activeSocket && peerId && roomId) {
      activeSocket.emit('call:reject', { to: peerId, roomId, reason: 'declined' });
    }
    cleanupCall(null);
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
    cleanupCall(null);
  }, [cleanupCall, declineIncomingCall]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    setCallState((prev) => {
      const nextMuted = !prev.isMuted;
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
      return { ...prev, isMuted: nextMuted };
    });
  }, []);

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

  // Keep socket synced whenever login/logout/reconnect creates or drops singleton
  useEffect(() => {
    const syncSocket = () => {
      const token = localStorage.getItem('token');
      const next = token ? getSocket() : null;
      if (!next && phaseRef.current !== 'idle') {
        cleanupCall(null);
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

    const onCallInvite = (data) => {
      const { from, callerName, callType, offer, roomId } = data || {};
      if (!from || !offer || !roomId) return;

      if (phaseRef.current !== 'idle' && phaseRef.current !== 'ended') {
        socket.emit('call:busy', { to: String(from), roomId });
        return;
      }

      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }

      clearTimers();
      sessionRef.current = {
        roomId,
        peerId: String(from),
        peerName: callerName || 'LegalReach User',
        callType: callType === 'audio' ? 'audio' : 'video',
        offer
      };

      setCallState({
        ...INITIAL_CALL_STATE,
        phase: 'incoming',
        roomId,
        peerId: String(from),
        peerName: callerName || 'LegalReach User',
        callType: callType === 'audio' ? 'audio' : 'video',
        isAudioOnly: callType === 'audio',
        connectionState: 'Incoming call',
        countdown: RING_TIMEOUT_SEC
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
          cleanupCall(null);
        }
      }, RING_TIMEOUT_SEC * 1000);
    };

    const onCallAnswer = ({ answer, roomId }) => {
      if (!answer || sessionRef.current.roomId !== roomId || !peerRef.current) return;
      setCallState((prev) => ({
        ...prev,
        phase: 'connecting',
        connectionState: 'Connecting...'
      }));
      try {
        peerRef.current.signal(answer);
      } catch {
        // ignore invalid SDP signal
      }
    };

    const onCallIce = ({ candidate, roomId }) => {
      if (!candidate || !roomId) return;
      if (sessionRef.current.roomId === roomId && peerRef.current) {
        try {
          peerRef.current.signal(candidate);
        } catch {
          // ignore invalid ICE signal
        }
      } else {
        const list = incomingBufferRef.current.get(roomId) || [];
        list.push(candidate);
        incomingBufferRef.current.set(roomId, list);
      }
    };

    const onCallReject = ({ roomId, reason }) => {
      if (sessionRef.current.roomId !== roomId) return;
      const msg = reason === 'missed' ? 'No answer (missed call).' : 'Call declined.';
      cleanupCall(msg);
    };

    const onCallBusy = ({ roomId }) => {
      if (sessionRef.current.roomId !== roomId) return;
      cleanupCall(`${sessionRef.current.peerName || 'Recipient'} is busy on another call.`);
    };

    const onCallEnd = ({ roomId }) => {
      if (sessionRef.current.roomId !== roomId) return;
      cleanupCall(phaseRef.current === 'incoming' ? null : 'Call ended by peer.');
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
  }, [socketRefState, clearTimers, cleanupCall]);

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

  const value = {
    callState,
    localStream,
    remoteStream,
    startCall,
    acceptIncomingCall,
    declineIncomingCall,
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
          onAccept={acceptIncomingCall}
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
          onEndCall={endCall}
          onDismiss={dismissNotice}
        />
      )}
    </CallContext.Provider>
  );
};

export const useCall = () => {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used inside a CallProvider');
  }
  return ctx;
};
