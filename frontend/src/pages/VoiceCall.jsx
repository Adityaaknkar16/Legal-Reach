import React, { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Phone, Video, ArrowLeft } from 'lucide-react';
import { useCall } from '../context/CallContext';

/**
 * Direct-link wrapper page for /voice-call routes.
 * Launches the global WebRTC CallContext session when invoked with receiverId & initiator params.
 */
const VoiceCall = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { callState, startCall } = useCall();
  const triggeredRef = useRef(false);

  const roomId = searchParams.get('roomId');
  const receiverId = searchParams.get('receiverId');
  const peerName = searchParams.get('peerName') || searchParams.get('userName') || 'Consultation Peer';
  const callType = searchParams.get('callType') === 'audio' ? 'audio' : 'video';
  const initiator = searchParams.get('initiator') === 'true';

  useEffect(() => {
    if (initiator && receiverId && !triggeredRef.current && callState.phase === 'idle') {
      triggeredRef.current = true;
      startCall({
        to: receiverId,
        peerName,
        callType,
        customRoomId: roomId || null
      });
    }
  }, [initiator, receiverId, peerName, callType, roomId, callState.phase, startCall]);

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 64px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: 'linear-gradient(180deg, #f6faf7 0%, #f4f7f5 100%)',
        color: '#0b0f0e',
        fontFamily: "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        textAlign: 'center',
        gap: '14px'
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '24px',
          padding: '32px',
          maxWidth: '420px',
          width: '100%',
          boxShadow: '0 16px 40px rgba(11, 15, 14, 0.08)'
        }}
      >
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            background: '#e8f1ec',
            color: '#1e3a2f',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '12px'
          }}
        >
          {callType === 'audio' ? <Phone size={24} /> : <Video size={24} />}
        </div>
        <h2 style={{ margin: '0 0 8px 0', fontSize: '20px' }}>
          WebRTC {callType === 'audio' ? 'Voice' : 'Video'} Consultation
        </h2>
        <p style={{ margin: '0 0 22px 0', color: '#5c6660', fontSize: '14px' }}>
          {callState.statusNotice ||
            (callState.phase === 'idle'
              ? `Ready to start a peer-to-peer call${peerName ? ` with ${peerName}` : ''}.`
              : `Call status: ${callState.connectionState}`)}
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {receiverId && callState.phase === 'idle' && (
            <button
              type="button"
              onClick={() => startCall({ to: receiverId, peerName, callType })}
              style={{
                background: '#0b0f0e',
                color: '#ffffff',
                border: 'none',
                borderRadius: '9999px',
                padding: '10px 18px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              Start Call
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/chat')}
            style={{
              background: '#e8f1ec',
              color: '#0b0f0e',
              border: 'none',
              borderRadius: '9999px',
              padding: '10px 18px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <ArrowLeft size={16} /> Back to Messages
          </button>
        </div>
      </div>
    </div>
  );
};

export default VoiceCall;
