import React, {
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, AlertCircle, CheckCircle2, Info, RotateCcw, X } from 'lucide-react';
import store from '../store';
import { getSocket } from '../utils/socket';
import { showDesktopNotification } from '../utils/browserNotifications';
import { ToastContext } from './useToast';
import '../components/notifications/ToastContainer.css';

const formatMessageNotificationPreview = (msg) => {
  if (msg?.type === 'call') return msg.text || msg.message || 'Call notification';
  if (msg?.type === 'voice') return 'Sent a voice note';
  if (msg?.type === 'attachments') return 'Shared a document or image';
  if (msg?.type === 'appointment') return 'Updated consultation appointment';
  if (msg?.isE2EE) return 'New encrypted message';
  const raw = msg?.text || msg?.message || '';
  return raw.length > 70 ? `${raw.slice(0, 70)}...` : raw || 'New message';
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const [undoItem, setUndoItem] = useState(null);
  const [socketInstance, setSocketInstance] = useState(null);
  const undoTimerRef = useRef(null);
  const pendingUndoRef = useRef(null);
  const navigate = useNavigate();

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(({ title, body, variant = 'message', onClick, durationMs = 5000 }) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, body, variant, onClick }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, durationMs);
    return id;
  }, []);

  const flushPendingCommit = useCallback(() => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const pending = pendingUndoRef.current;
    pendingUndoRef.current = null;
    setUndoItem(null);
    if (pending?.onCommit) {
      Promise.resolve(pending.onCommit()).catch(() => {});
    }
  }, []);

  /**
   * Displays a 5-second reversible Undo snackbar instead of a confirmation modal.
   */
  const showUndo = useCallback(({ message, onUndo, onCommit, undoLabel = 'Undo', durationMs = 5000 }) => {
    if (pendingUndoRef.current) {
      flushPendingCommit();
    }

    const id = `undo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const entry = { id, message, onUndo, onCommit, undoLabel, durationMs };
    pendingUndoRef.current = entry;
    setUndoItem(entry);

    undoTimerRef.current = window.setTimeout(() => {
      if (pendingUndoRef.current?.id === id) {
        flushPendingCommit();
      }
    }, durationMs);

    return id;
  }, [flushPendingCommit]);

  const handleUndoClick = useCallback(() => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const pending = pendingUndoRef.current;
    pendingUndoRef.current = null;
    setUndoItem(null);
    if (pending?.onUndo) {
      Promise.resolve(pending.onUndo()).catch(() => {});
    }
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const syncSocket = () => {
      const token = localStorage.getItem('token');
      setSocketInstance(token ? getSocket() : null);
    };
    syncSocket();
    window.addEventListener('lr:socket-changed', syncSocket);
    window.addEventListener('storage', syncSocket);
    return () => {
      window.removeEventListener('lr:socket-changed', syncSocket);
      window.removeEventListener('storage', syncSocket);
    };
  }, []);

  useEffect(() => {
    if (!socketInstance) return undefined;

    const onMessageNew = (message) => {
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      if (!user?._id || !message) return;

      const senderId = String(message.senderId || message.sender || '');
      if (!senderId || senderId === String(user._id)) return;

      const chatState = store.getState().chat;
      const convPeer = chatState.conversations.find((c) => c._id === senderId);
      const senderName = convPeer?.name || message.senderName || 'LegalReach Peer';
      const preview = formatMessageNotificationPreview(message);

      const openPeerChat = () => {
        navigate(`/chat?receiverId=${senderId}&receiverName=${encodeURIComponent(senderName)}`);
      };

      if (document.hidden) {
        showDesktopNotification(`New message from ${senderName}`, {
          body: preview,
          tag: `msg-${senderId}`,
          onClick: openPeerChat
        });
        return;
      }

      const isViewingSenderChat =
        window.location.pathname === '/chat' &&
        String(chatState.selectedPeerId) === senderId;

      if (!isViewingSenderChat) {
        addToast({
          title: senderName,
          body: preview,
          variant: 'message',
          onClick: openPeerChat
        });
      }
    };

    socketInstance.on('message:new', onMessageNew);
    return () => {
      socketInstance.off('message:new', onMessageNew);
    };
  }, [socketInstance, addToast, navigate]);

  const renderToastIcon = (variant) => {
    if (variant === 'error') return <AlertCircle size={16} />;
    if (variant === 'success') return <CheckCircle2 size={16} />;
    if (variant === 'info') return <Info size={16} />;
    return <MessageSquare size={16} />;
  };

  return (
    <ToastContext.Provider value={{ addToast, removeToast, showUndo }}>
      {children}
      {toasts.length > 0 && (
        <div className="lr-toast-stack" role="region" aria-label="Notifications" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`lr-toast-card ${toast.onClick ? 'is-clickable' : ''}`}
              onClick={() => {
                if (toast.onClick) {
                  toast.onClick();
                  removeToast(toast.id);
                }
              }}
            >
              <div className={`lr-toast-icon ${toast.variant === 'error' ? 'is-error' : ''}`}>
                {renderToastIcon(toast.variant)}
              </div>
              <div className="lr-toast-body">
                <div className="lr-toast-title">{toast.title}</div>
                {toast.body && <div className="lr-toast-text">{toast.body}</div>}
              </div>
              <button
                type="button"
                className="lr-toast-close lr-tap-target"
                aria-label="Dismiss notification"
                onClick={(e) => {
                  e.stopPropagation();
                  removeToast(toast.id);
                }}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {undoItem && (
        <div
          key={undoItem.id}
          className="lr-undo-snackbar"
          role="status"
          aria-live="assertive"
        >
          <span className="lr-undo-message">{undoItem.message}</span>
          <button
            type="button"
            className="lr-undo-action-btn lr-tap-target"
            onClick={handleUndoClick}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>{undoItem.undoLabel}</span>
          </button>
          <button
            type="button"
            className="lr-toast-close lr-tap-target"
            onClick={flushPendingCommit}
            aria-label="Dismiss undo action"
          >
            <X size={15} />
          </button>
          <span
            className="lr-undo-progress"
            style={{ animationDuration: `${undoItem.durationMs}ms` }}
            aria-hidden="true"
          />
        </div>
      )}
    </ToastContext.Provider>
  );
};

export default ToastProvider;
