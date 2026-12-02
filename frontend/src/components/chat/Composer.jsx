import React, { useState, useRef } from 'react';
import { Paperclip, Mic, Square, Send, X, FileText } from 'lucide-react';

/**
 * Pill message composer with file preview chips, MediaRecorder voice notes, and Enter/Shift+Enter handling.
 * @param {Object} props
 * @param {(payload: { text: string, files: File[] }) => void} props.onSend - Sends text and/or attached files.
 * @param {(audioBlob: Blob, durationSec: number) => void} props.onSendVoice - Sends recorded voice clip.
 * @param {(isTyping: boolean) => void} props.onTyping - Typing indicator callback.
 * @param {boolean} props.disabled - Disables composer when no peer is selected.
 */
const Composer = ({ onSend, onSendVoice, onTyping, disabled }) => {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  const fileRef = useRef(null);
  const recorderRef = useRef(null);
  const timerRef = useRef(null);
  const chunksRef = useRef([]);

  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    onTyping?.(val.trim().length > 0);
  };

  const handleSubmit = () => {
    if (disabled || (!text.trim() && files.length === 0)) return;
    onSend({ text: text.trim(), files });
    setText('');
    setFiles([]);
    onTyping?.(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const startRecording = async () => {
    if (disabled || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        if (blob.size > 0) onSendVoice(blob, recSeconds || 1);
        setRecSeconds(0);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch (err) {
      console.error('Microphone error:', err);
    }
  };

  const stopRecording = () => {
    clearInterval(timerRef.current);
    recorderRef.current?.stop();
    setRecording(false);
  };

  const hasContent = text.trim().length > 0 || files.length > 0;

  return (
    <div className="lr-composer-wrap">
      {files.length > 0 && (
        <div className="lr-chips-row">
          {files.map((file, idx) => (
            <span key={idx} className="lr-file-chip">
              <FileText size={13} />
              <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {file.name}
              </span>
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                aria-label={`Remove ${file.name}`}
                style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, display: 'flex' }}
              >
                <X size={13} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="lr-composer-bar">
        <button
          type="button"
          className="lr-header-icon-btn"
          onClick={() => fileRef.current?.click()}
          disabled={disabled}
          aria-label="Attach files"
          title="Attach image or document"
        >
          <Paperclip size={18} />
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*,.pdf,.doc,.docx"
          style={{ display: 'none' }}
          onChange={(e) => {
            const picked = Array.from(e.target.files || []);
            if (picked.length) setFiles((prev) => [...prev, ...picked]);
            e.target.value = '';
          }}
        />

        <textarea
          rows={1}
          className="lr-composer-input"
          placeholder={recording ? `Recording voice note... ${recSeconds}s` : 'Write a Message'}
          aria-label="Write a Message"
          value={text}
          disabled={disabled || recording}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
        />

        {hasContent ? (
          <button
            type="button"
            className="lr-composer-send"
            onClick={handleSubmit}
            disabled={disabled}
            aria-label="Send message"
            title="Send message"
          >
            <Send size={17} />
          </button>
        ) : recording ? (
          <button
            type="button"
            className="lr-composer-send is-recording"
            onClick={stopRecording}
            aria-label="Stop and send voice recording"
            title="Stop & send voice note"
          >
            <Square size={15} />
          </button>
        ) : (
          <button
            type="button"
            className="lr-composer-send"
            onClick={startRecording}
            disabled={disabled}
            aria-label="Record voice message"
            title="Record voice note"
          >
            <Mic size={17} />
          </button>
        )}
      </div>
    </div>
  );
};

export default Composer;
