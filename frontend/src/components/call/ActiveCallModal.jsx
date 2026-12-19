import React, { useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Headphones,
  ShieldCheck,
  Lock,
  Wifi,
  AlertCircle,
  X
} from 'lucide-react';
import { formatCallDuration } from '../../utils/webrtc';
import StairsLoader from '../common/StairsLoader';
import './CallModal.css';

const QUALITY_META = {
  good: { label: 'HD Signal', color: '#3fbf6a' },
  fair: { label: 'Fair Signal', color: '#f5a524' },
  poor: { label: 'Weak Signal', color: '#f87171' }
};

/**
 * Full-screen WebRTC call modal with remote video, PiP local video, connection quality, permission recovery, and shortcuts.
 */
const ActiveCallModal = ({
  callState,
  localStream,
  remoteStream,
  onToggleMute,
  onToggleCamera,
  onToggleAudioOnly,
  onRetryAudioOnly,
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

  if (callState.phase === 'ended' && callState.permissionRecovery) {
    return (
      <div className="lr-incoming-backdrop" role="dialog" aria-modal="true" aria-label="Camera or microphone permission blocked">
        <div className="lr-incoming-card">
          <div className="lr-perm-icon-circle">
            <AlertCircle size={28} color="#f5a524" />
          </div>
          <h2 className="lr-incoming-name" style={{ fontSize: '18px', marginBottom: '8px' }}>
            Camera or Microphone Blocked
          </h2>
          <p className="lr-incoming-sub" style={{ marginBottom: '12px' }}>
            {callState.permissionRecovery.message}
          </p>
          <p style={{ margin: '0 0 18px', fontSize: '12.5px', color: '#cbd5cf', lineHeight: 1.5 }}>
            To enable: click the lock or site-settings icon in your browser address bar, allow Microphone and Camera, then retry — or start audio-only below.
          </p>
          <div style={{ display: 'flex', gap: '10px', width: '100%', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="lr-perm-btn is-primary lr-tap-target"
              onClick={onRetryAudioOnly}
            >
              <Headphones size={16} /> Try Audio Only
            </button>
            <button
              type="button"
              className="lr-perm-btn is-secondary lr-tap-target"
              onClick={onDismiss}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (callState.phase === 'ended' && callState.statusNotice) {
    return (
      <div className="lr-call-notice-toast" role="status">
        <div style={{ flex: 1 }}>{callState.statusNotice}</div>
        <button
          type="button"
          className="lr-tap-target"
          onClick={onDismiss}
          aria-label="Dismiss call notification"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#a3afa8',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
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
  const qualityInfo = QUALITY_META[callState.connectionQuality] || QUALITY_META.good;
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
                {callState.e2eeMediaEncrypted
                  ? 'E2EE Frames + DTLS'
                  : callState.e2eeActive
                    ? 'E2EE Signaling + DTLS'
                    : callState.isAudioOnly
                      ? 'Audio Call'
                      : 'WebRTC P2P'}
              </span>
              {isConnected && (
                <>
                  <span>·</span>
                  <span
                    className="lr-call-quality-badge"
                    aria-label={`Connection quality: ${qualityInfo.label}`}
                    style={{ color: qualityInfo.color }}
                  >
                    <Wifi size={12} aria-hidden="true" />
                    <span>{qualityInfo.label}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {callState.safetyCode && (
            <div
              className="lr-call-safety-pill"
              title="Verify this E2EE Security Code matches your peer to confirm no interception"
            >
              <Lock size={12} color="#3fbf6a" />
              <span>Code: {callState.safetyCode}</span>
            </div>
          )}
          <div className="lr-call-timer-pill">
            {isConnected ? formatCallDuration(callState.duration) : callState.connectionState}
          </div>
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
              {isConnected ? (
                callState.isAudioOnly
                  ? 'Switched to audio-only mode'
                  : 'Connected · Peer camera is off'
              ) : (
                <StairsLoader size="sm" color="#3fbf6a" label={callState.connectionState} />
              )}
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
          aria-label={callState.isMuted ? 'Unmute microphone (Ctrl+Shift+M)' : 'Mute microphone (Ctrl+Shift+M)'}
          title={callState.isMuted ? 'Unmute mic (Ctrl+Shift+M)' : 'Mute mic (Ctrl+Shift+M)'}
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
