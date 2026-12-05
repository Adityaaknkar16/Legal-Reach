import React, { useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Headphones,
  ShieldCheck,
  X
} from 'lucide-react';
import { formatCallDuration } from '../../utils/webrtc';
import './CallModal.css';

/**
 * Full-screen WebRTC call modal with large remote video, PiP local video, media toggles, and timer.
 */
const ActiveCallModal = ({
  callState,
  localStream,
  remoteStream,
  onToggleMute,
  onToggleCamera,
  onToggleAudioOnly,
  onEndCall,
  onDismiss
}) => {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream || null;
    }
  }, [localStream, callState.isCameraOff, callState.isAudioOnly]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream || null;
    }
  }, [remoteStream]);

  if (callState.phase === 'ended' && callState.statusNotice) {
    return (
      <div className="lr-call-notice-toast" role="status">
        <div style={{ flex: 1 }}>{callState.statusNotice}</div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss call notification"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#a3afa8',
            cursor: 'pointer',
            display: 'flex',
            padding: '2px'
          }}
        >
          <X size={16} />
        </button>
      </div>
    );
  }

  const initial = (callState.peerName || 'U').trim().charAt(0).toUpperCase();
  const isConnected = callState.phase === 'connected';
  const showRemoteVideo = Boolean(
    remoteStream && callState.remoteHasVideo && !callState.isAudioOnly
  );
  const showLocalPip = Boolean(
    localStream && !callState.isAudioOnly && !callState.isCameraOff
  );

  return (
    <div className="lr-active-call-overlay" role="dialog" aria-modal="true" aria-label="Active consultation call">
      <div className="lr-active-call-topbar">
        <div className="lr-call-peer-meta">
          <div className="lr-call-peer-avatar">{initial}</div>
          <div>
            <div className="lr-call-peer-title">{callState.peerName || 'Consultation Peer'}</div>
            <div className="lr-call-status-row">
              <span className={`lr-call-status-dot ${isConnected ? 'is-connected' : ''}`} />
              <span>{callState.connectionState}</span>
              <span>·</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={12} color="#3fbf6a" />
                {callState.isAudioOnly ? 'Audio Call' : 'WebRTC P2P'}
              </span>
            </div>
          </div>
        </div>

        <div className="lr-call-timer-pill">
          {isConnected ? formatCallDuration(callState.duration) : callState.connectionState}
        </div>
      </div>

      {callState.statusNotice && (
        <div
          style={{
            alignSelf: 'center',
            background: 'rgba(220, 38, 38, 0.2)',
            border: '1px solid rgba(248, 113, 113, 0.45)',
            color: '#fecaca',
            padding: '8px 14px',
            borderRadius: '10px',
            fontSize: '13px',
            zIndex: 5
          }}
        >
          {callState.statusNotice}
        </div>
      )}

      <div className="lr-call-stage">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`lr-remote-video ${showRemoteVideo ? '' : 'is-hidden'}`}
        />

        {!showRemoteVideo && (
          <div className="lr-audio-stage-card">
            <div className="lr-audio-stage-avatar">{initial}</div>
            <div style={{ fontSize: '20px', fontWeight: 600 }}>
              {callState.peerName || 'Consultation Peer'}
            </div>
            <div style={{ fontSize: '13.5px', color: '#a3afa8' }}>
              {isConnected
                ? callState.isAudioOnly
                  ? 'Switched to audio-only mode'
                  : 'Connected · Peer camera is off'
                : callState.connectionState}
            </div>
          </div>
        )}

        {showLocalPip && (
          <div className="lr-local-pip">
            <video ref={localVideoRef} autoPlay playsInline muted />
          </div>
        )}
      </div>

      <div className="lr-call-controls-bar">
        <button
          type="button"
          className={`lr-call-ctrl-btn ${callState.isMuted ? 'is-active-off' : ''}`}
          onClick={onToggleMute}
          aria-label={callState.isMuted ? 'Unmute microphone' : 'Mute microphone'}
          title={callState.isMuted ? 'Unmute mic' : 'Mute mic'}
        >
          {callState.isMuted ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        <button
          type="button"
          className={`lr-call-ctrl-btn ${callState.isCameraOff ? 'is-active-off' : ''}`}
          onClick={onToggleCamera}
          aria-label={callState.isCameraOff ? 'Turn camera on' : 'Turn camera off'}
          title={callState.isCameraOff ? 'Enable camera' : 'Disable camera'}
        >
          {callState.isCameraOff ? <VideoOff size={20} /> : <Video size={20} />}
        </button>

        <button
          type="button"
          className={`lr-call-ctrl-btn ${callState.isAudioOnly ? 'is-active-off' : ''}`}
          onClick={onToggleAudioOnly}
          aria-label={callState.isAudioOnly ? 'Switch to video mode' : 'Switch to audio-only mode'}
          title={callState.isAudioOnly ? 'Switch to video call' : 'Switch to audio-only'}
        >
          <Headphones size={20} />
        </button>

        <button
          type="button"
          className="lr-call-ctrl-btn is-hangup"
          onClick={onEndCall}
          aria-label="End call"
        >
          <PhoneOff size={18} />
          <span>End Call</span>
        </button>
      </div>
    </div>
  );
};

export default ActiveCallModal;
