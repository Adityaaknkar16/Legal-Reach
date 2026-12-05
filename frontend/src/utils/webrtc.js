import { TURN_URL, TURN_USERNAME, TURN_CREDENTIAL } from '../config/env';

/**
 * Returns WebRTC RTCIceServer configuration.
 * Uses Google public STUN servers by default and appends optional TURN credentials from env.
 */
export const getIceConfig = () => {
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];

  if (TURN_URL) {
    const turnConfig = { urls: TURN_URL };
    if (TURN_USERNAME) turnConfig.username = TURN_USERNAME;
    if (TURN_CREDENTIAL) turnConfig.credential = TURN_CREDENTIAL;
    iceServers.push(turnConfig);
  }

  return { iceServers };
};

/**
 * Maps browser getUserMedia errors to user-friendly messages.
 */
export const formatMediaError = (err, callType = 'video') => {
  const name = err?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return callType === 'video'
      ? 'Camera and microphone permission was denied. Please enable access in browser settings.'
      : 'Microphone permission was denied. Please enable access in browser settings.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return callType === 'video'
      ? 'No camera or microphone was detected on this device.'
      : 'No microphone was detected on this device.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Your camera or microphone is currently in use by another application.';
  }
  if (name === 'SecurityError') {
    return 'WebRTC media access requires a secure HTTPS connection (or localhost).';
  }
  return err?.message || 'Unable to access microphone/camera.';
};

/**
 * Formats call elapsed seconds into MM:SS or H:MM:SS.
 */
export const formatCallDuration = (totalSeconds = 0) => {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const rem = secs % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(rem).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
};

/**
 * Plays a gentle synthesized two-tone incoming ringtone via Web Audio API.
 * Returns a stop() function to halt audio and clean up the AudioContext.
 */
export const createRingtonePlayer = () => {
  let ctx = null;
  let intervalId = null;
  let stopped = false;

  const playPulse = () => {
    if (stopped) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ctx) {
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
      gain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(440, now);
      osc2.frequency.setValueAtTime(480, now);
      osc1.connect(gain);
      osc2.connect(gain);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.72);
      osc2.stop(now + 0.72);
    } catch {
      // Ignore autoplay blocks prior to user interaction
    }
  };

  playPulse();
  intervalId = window.setInterval(playPulse, 2300);

  return () => {
    stopped = true;
    if (intervalId) {
      window.clearInterval(intervalId);
      intervalId = null;
    }
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  };
};
