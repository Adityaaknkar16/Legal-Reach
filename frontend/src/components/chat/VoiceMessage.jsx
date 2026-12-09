import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause } from 'lucide-react';
import { decryptFileFromE2EE } from '../../utils/cryptoUtils';

const WAVE_BARS = [10, 18, 14, 22, 16, 24, 12, 19, 23, 15, 11, 20, 24, 17, 13, 21, 15, 9, 18, 22, 14, 16, 12, 19];

const formatSeconds = (sec = 0) => {
  const total = Math.max(0, Math.round(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
};

/**
 * Voice note pill player with interactive waveform progress fill and E2EE audio decryption.
 * @param {Object} props
 * @param {string} props.audioUrl - URL or data URI of the audio clip.
 * @param {string} [props.audioKey] - Base64url AES-256-GCM key for encrypted audio blobs.
 * @param {string} [props.audioMimeType='audio/webm'] - MIME type for decrypted audio blob.
 * @param {number} [props.duration=0] - Clip duration in seconds.
 */
const VoiceMessage = ({ audioUrl, audioKey = null, audioMimeType = 'audio/webm', duration = 0 }) => {
  const audioRef = useRef(null);
  const durationRef = useRef(duration);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration);

  useEffect(() => {
    durationRef.current = totalDuration;
  }, [totalDuration]);

  useEffect(() => {
    let cancelled = false;
    let audio = null;

    const onLoaded = () => {
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
        durationRef.current = audio.duration;
        setTotalDuration(audio.duration);
      }
    };
    const onTimeUpdate = () => {
      if (!audio) return;
      const denom = audio.duration || durationRef.current || 1;
      setProgress(Math.min(1, audio.currentTime / denom));
    };
    const onEnded = () => {
      setPlaying(false);
      setProgress(0);
    };

    const setup = async () => {
      let playableUrl = audioUrl;
      if (audioKey && audioUrl) {
        try {
          playableUrl = await decryptFileFromE2EE(audioUrl, audioKey, audioMimeType || 'audio/webm');
        } catch {
          playableUrl = audioUrl;
        }
      }
      if (cancelled || !playableUrl) return;

      audio = new Audio(playableUrl);
      audioRef.current = audio;
      audio.addEventListener('loadedmetadata', onLoaded);
      audio.addEventListener('timeupdate', onTimeUpdate);
      audio.addEventListener('ended', onEnded);
    };

    setup();

    return () => {
      cancelled = true;
      if (audio) {
        audio.pause();
        audio.removeEventListener('loadedmetadata', onLoaded);
        audio.removeEventListener('timeupdate', onTimeUpdate);
        audio.removeEventListener('ended', onEnded);
      }
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
    };
  }, [audioUrl, audioKey, audioMimeType]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };

  const filledCount = Math.round(progress * WAVE_BARS.length);

  return (
    <div className="lr-voice-pill">
      <button
        type="button"
        className="lr-voice-play-btn"
        onClick={togglePlayback}
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
      >
        {playing ? <Pause size={15} /> : <Play size={15} style={{ marginLeft: '2px' }} />}
      </button>

      <div className="lr-waveform" aria-hidden="true">
        {WAVE_BARS.map((height, idx) => (
          <span
            key={idx}
            className={`lr-wave-bar ${idx < filledCount ? 'is-filled' : ''}`}
            style={{ height: `${height}px` }}
          />
        ))}
      </div>

      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--lr-grey-500)' }}>
        {formatSeconds(totalDuration)}
      </span>
    </div>
  );
};

export default VoiceMessage;
