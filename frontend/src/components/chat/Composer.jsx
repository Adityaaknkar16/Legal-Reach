import React, { useState, useRef } from 'react';
import { Paperclip, Mic, Square, Send, X, FileText, AlertCircle } from 'lucide-react';
import { requestNotificationPermission } from '../../utils/browserNotifications';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file
const MAX_FILES_PER_MESSAGE = 10;

const isAllowedChatFile = (file) => {
  const mime = String(file.type || '').toLowerCase();
  const ext = file.name?.split('.').pop()?.toLowerCase() || '';
  if (mime.startsWith('image/')) return true;
  if (mime === 'application/pdf' || ext === 'pdf') return true;
  if (
    mime === 'application/msword' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === 'doc' ||
    ext === 'docx'
  ) {
    return true;
  }
  return false;
};

const formatFileSize = (bytes) => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * Pill message composer with file preview chips, size/type limits, upload progress, and voice notes.
 */
const Composer = ({
  onSend,
  onSendVoice,
  onTyping,
  disabled,
  uploadProgress = null
}) => {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [fileError, setFileError] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  const fileRef = useRef(null);
  const recorderRef = useRef(null);
  const timerRef = useRef(null);
  const chunksRef = useRef([]);

  const isUploading = Boolean(uploadProgress);

  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    onTyping?.(val.trim().length > 0);
  };

  const handlePickFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (!picked.length) return;

    setFileError('');
    const valid = [];
    for (const file of picked) {
      if (!isAllowedChatFile(file)) {
        setFileError(`"${file.name}" is unsupported. Allowed: images, PDF, DOC, DOCX.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFileError(`"${file.name}" exceeds the 10 MB size limit.`);
        continue;
      }
      valid.push(file);
    }

    if (valid.length) {
      setFiles((prev) => {
        const merged = [...prev, ...valid];
        if (merged.length > MAX_FILES_PER_MESSAGE) {
          setFileError(`Maximum ${MAX_FILES_PER_MESSAGE} attachments per message.`);
          return merged.slice(0, MAX_FILES_PER_MESSAGE);
        }
        return merged;
      });
    }
  };

  const handleSubmit = async () => {
    if (disabled || isUploading || (!text.trim() && files.length === 0)) return;
    requestNotificationPermission();
    const textToSend = text.trim();
    const filesToSend = files;
    setText('');
    setFiles([]);
    setFileError('');
    onTyping?.(false);
    await onSend({ text: textToSend, files: filesToSend });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const startRecording = async () => {
    if (disabled || isUploading || !navigator.mediaDevices?.getUserMedia) return;
    requestNotificationPermission();
    setFileError('');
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
        if (blob.size > MAX_FILE_BYTES) {
          setFileError('Recorded voice note exceeds the 10 MB limit.');
        } else if (blob.size > 0) {
          onSendVoice(blob, recSeconds || 1);
        }
        setRecSeconds(0);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      setFileError('Microphone permission denied or unavailable.');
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
      {fileError && (
        <div className="lr-upload-error" role="alert">
          <AlertCircle size={14} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{fileError}</span>
          <button
            type="button"
            onClick={() => setFileError('')}
            aria-label="Dismiss file error"
            style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, display: 'flex', color: 'inherit' }}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {uploadProgress && (
        <div className="lr-upload-progress" role="status" aria-live="polite">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 500 }}>
            <span>{uploadProgress.label || 'Uploading attachment...'}</span>
            <span>{uploadProgress.percent}%</span>
          </div>
          <div className="lr-upload-progress-track">
            <div
              className="lr-upload-progress-fill"
              style={{ width: `${Math.min(100, Math.max(0, uploadProgress.percent))}%` }}
            />
          </div>
        </div>
      )}

      {files.length > 0 && (
        <div className="lr-chips-row">
          {files.map((file, idx) => (
            <span key={`${file.name}-${idx}`} className="lr-file-chip">
              <FileText size={13} />
              <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {file.name}
              </span>
              <span style={{ opacity: 0.65, fontSize: '11px' }}>({formatFileSize(file.size)})</span>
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
          disabled={disabled || isUploading}
          aria-label="Attach files"
          title="Attach image or document (max 10 MB)"
        >
          <Paperclip size={18} />
        </button>
        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*,.pdf,.doc,.docx"
          style={{ display: 'none' }}
          onChange={handlePickFiles}
        />

        <textarea
          rows={1}
          className="lr-composer-input"
          placeholder={recording ? `Recording voice note... ${recSeconds}s` : 'Write a Message'}
          aria-label="Write a Message"
          value={text}
          disabled={disabled || recording || isUploading}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
        />

        {hasContent ? (
          <button
            type="button"
            className="lr-composer-send"
            onClick={handleSubmit}
            disabled={disabled || isUploading}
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
            disabled={disabled || isUploading}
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
