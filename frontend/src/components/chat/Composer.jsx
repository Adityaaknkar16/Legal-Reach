import React, { useState, useRef, useEffect } from 'react';
import { Paperclip, Mic, Square, Send, X, FileText, AlertCircle, UploadCloud } from 'lucide-react';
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

const ProgressRing = ({ percent = 0 }) => {
  const radius = 7;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      aria-label={`Uploading ${clamped}%`}
      style={{ flexShrink: 0, transform: 'rotate(-90deg)' }}
    >
      <circle cx="9" cy="9" r={radius} fill="none" stroke="rgba(11,15,14,0.16)" strokeWidth="2.4" />
      <circle
        cx="9"
        cy="9"
        r={radius}
        fill="none"
        stroke="#3fbf6a"
        strokeWidth="2.4"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  );
};

const readStoredDraft = (key) => {
  if (!key) return '';
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
};

/**
 * Pill message composer with draft autosave, drag-and-drop, progress rings, and voice notes.
 */
const Composer = ({
  onSend,
  onSendVoice,
  onTyping,
  disabled,
  uploadProgress = null,
  draftKey = ''
}) => {
  const activeKey = draftKey || '__default__';
  const [draftsByKey, setDraftsByKey] = useState(() => ({
    [activeKey]: readStoredDraft(draftKey)
  }));
  const [filesByKey, setFilesByKey] = useState({});
  const [errorByKey, setErrorByKey] = useState({});
  const [isDragging, setIsDragging] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  const fileRef = useRef(null);
  const recorderRef = useRef(null);
  const timerRef = useRef(null);
  const recStartTimeRef = useRef(0);
  const chunksRef = useRef([]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.onstop = null;
          recorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors during unmount
        }
      }
    };
  }, []);

  const isUploading = Boolean(uploadProgress);
  const text = Object.prototype.hasOwnProperty.call(draftsByKey, activeKey)
    ? draftsByKey[activeKey]
    : readStoredDraft(draftKey);
  const files = filesByKey[activeKey] || [];
  const fileError = errorByKey[activeKey] || '';

  const setText = (nextText) => {
    setDraftsByKey((prev) => ({ ...prev, [activeKey]: nextText }));
  };

  const setFileError = (nextError) => {
    setErrorByKey((prev) => ({ ...prev, [activeKey]: nextError }));
  };

  const setFiles = (updater) => {
    setFilesByKey((prev) => {
      const current = prev[activeKey] || [];
      const next = typeof updater === 'function' ? updater(current) : updater;
      return { ...prev, [activeKey]: next };
    });
  };

  const persistDraft = (val) => {
    if (!draftKey) return;
    try {
      if (val && val.length > 0) {
        localStorage.setItem(draftKey, val);
      } else {
        localStorage.removeItem(draftKey);
      }
    } catch {
      // ignore storage quota errors
    }
  };

  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    persistDraft(val);
    onTyping?.(val.trim().length > 0);
  };

  const processIncomingFiles = (picked) => {
    if (!picked?.length) return;
    setFileError('');
    const valid = [];
    for (const file of picked) {
      if (!isAllowedChatFile(file)) {
        setFileError(`"${file.name}" is unsupported. Send a PDF, DOC, DOCX, or image (max 10 MB).`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        setFileError(`"${file.name}" is ${formatFileSize(file.size)} — max allowed size is 10 MB.`);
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

  const handlePickFiles = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    processIncomingFiles(picked);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled || isUploading) return;
    const dropped = Array.from(e.dataTransfer?.files || []);
    processIncomingFiles(dropped);
  };

  const handleSubmit = async () => {
    if (disabled || isUploading || (!text.trim() && files.length === 0)) return;
    requestNotificationPermission();
    const textToSend = text.trim();
    const filesToSend = files;
    setText('');
    persistDraft('');
    setFileError('');
    onTyping?.(false);
    await onSend({ text: textToSend, files: filesToSend });
    setFiles([]);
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
        const elapsedSec = Math.max(1, Math.round((Date.now() - recStartTimeRef.current) / 1000));
        if (blob.size > MAX_FILE_BYTES) {
          setFileError('Recorded voice note exceeds the 10 MB limit.');
        } else if (blob.size > 0) {
          onSendVoice(blob, elapsedSec);
        }
        setRecSeconds(0);
      };
      recStartTimeRef.current = Date.now();
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    } catch {
      setFileError('Microphone permission is blocked. Enable mic access in browser site settings.');
    }
  };

  const stopRecording = () => {
    clearInterval(timerRef.current);
    recorderRef.current?.stop();
    setRecording(false);
  };

  const hasContent = text.trim().length > 0 || files.length > 0;

  return (
    <div
      className={`lr-composer-wrap ${isDragging ? 'is-drag-over' : ''}`}
      onDragEnter={(e) => {
        e.preventDefault();
        if (!disabled && !isUploading) setIsDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled && !isUploading) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div className="lr-drop-banner" role="status">
          <UploadCloud size={16} aria-hidden="true" />
          <span>Drop PDF, image, or document here to encrypt &amp; attach (max 10 MB)</span>
        </div>
      )}

      {fileError && (
        <div className="lr-upload-error" role="alert">
          <AlertCircle size={14} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1 }}>{fileError}</span>
          <button
            type="button"
            className="lr-tap-target"
            onClick={() => setFileError('')}
            aria-label="Dismiss file error"
            style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'inherit' }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {files.length > 0 && (
        <div className="lr-chips-row">
          {files.map((file, idx) => (
            <span key={`${file.name}-${idx}`} className="lr-file-chip">
              {isUploading ? <ProgressRing percent={uploadProgress.percent} /> : <FileText size={13} />}
              <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {file.name}
              </span>
              <span style={{ opacity: 0.65, fontSize: '11px' }}>
                {isUploading ? `${uploadProgress.percent}%` : `(${formatFileSize(file.size)})`}
              </span>
              {!isUploading && (
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Remove ${file.name}`}
                  style={{ border: 'none', background: 'none', cursor: 'pointer', minWidth: '28px', minHeight: '28px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={13} />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {uploadProgress && files.length === 0 && (
        <div className="lr-upload-progress" role="status" aria-live="polite">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', fontWeight: 500, gap: '8px' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <ProgressRing percent={uploadProgress.percent} />
              {uploadProgress.label || 'Encrypting & uploading...'}
            </span>
            <span>{uploadProgress.percent}%</span>
          </div>
        </div>
      )}

      <div className="lr-composer-bar">
        <button
          type="button"
          className="lr-header-icon-btn lr-tap-target"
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
          placeholder={recording ? `Recording voice note... ${recSeconds}s` : 'Write a message (Enter to send, Shift+Enter for newline)'}
          aria-label="Write a message"
          value={text}
          disabled={disabled || recording || isUploading}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
        />

        {hasContent ? (
          <button
            type="button"
            className="lr-composer-send lr-tap-target"
            onClick={handleSubmit}
            disabled={disabled || isUploading}
            aria-label="Send message"
            title="Send message (Enter)"
          >
            <Send size={17} />
          </button>
        ) : recording ? (
          <button
            type="button"
            className="lr-composer-send is-recording lr-tap-target"
            onClick={stopRecording}
            aria-label="Stop and send voice recording"
            title="Stop & send voice note"
          >
            <Square size={15} />
          </button>
        ) : (
          <button
            type="button"
            className="lr-composer-send lr-tap-target"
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
