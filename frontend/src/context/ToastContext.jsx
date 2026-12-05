import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare, AlertCircle, X } from 'lucide-react';
import store from '../store';
import { getSocket } from '../utils/socket';
import { showDesktopNotification } from '../utils/browserNotifications';
import '../components/notifications/ToastContainer.css';

const ToastContext = createContext(null);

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
  const [socketInstance, setSocketInstance] = useState(null);
  const navigate = useNavigate();

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(({ title, body, variant = 'message', onClick }) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, body, variant, onClick }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
    return id;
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

  return (
    <ToastContext.Provider value={{ addToast, removeToast }}>
      {children}
      {toasts.length > 0 && (
        <div className="lr-toast-stack" role="region" aria-label="Notifications">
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
                {toast.variant === 'error' ? <AlertCircle size={16} /> : <MessageSquare size={16} />}
              </div>
              <div className="lr-toast-body">
                <div className="lr-toast-title">{toast.title}</div>
                {toast.body && <div className="lr-toast-text">{toast.body}</div>}
              </div>
              <button
                type="button"
                className="lr-toast-close"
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
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
