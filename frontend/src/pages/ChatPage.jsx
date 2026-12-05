import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import { WifiOff } from 'lucide-react';
import { API_URL } from '../config/env';
import { initSocket } from '../utils/socket';
import { bindChatSocketListeners } from '../utils/socketListeners';
import { useCall } from '../context/useCall';
import { useToast } from '../context/useToast';
import { generateRoomKey, encryptMessage, decryptMessage } from '../utils/cryptoUtils';
import { USE_MOCK_CHAT, MOCK_CONVERSATIONS, MOCK_MESSAGES_BY_PEER } from '../data/mockChatData';
import {
  setConversations,
  upsertConversationPeer,
  selectPeer,
  togglePinConversation,
  setInitialMessages,
  prependOlderMessages,
  setPaginationState,
  addOptimisticMessage,
  confirmMessageSent,
  markMessageFailed,
  enqueuePendingMessage,
  removePendingMessage,
  updateAppointmentStatusInChat
} from '../store/chatSlice';
import ChatLayout from '../components/chat/ChatLayout';
import IconRail from '../components/chat/IconRail';
import ConversationList from '../components/chat/ConversationList';
import ChatHeader from '../components/chat/ChatHeader';
import MessageList from '../components/chat/MessageList';
import Composer from '../components/chat/Composer';
import './ChatPage.css';

const PAGE_LIMIT = 30;
const getConvId = (a, b) => [String(a), String(b)].sort().join('_');

const ChatPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { startCall: startWebRtcCall } = useCall();
  const toast = useToast();

  const initialReceiverId = searchParams.get('receiverId');
  const initialReceiverName = searchParams.get('receiverName');
  const mockQuery = searchParams.get('mock') === 'true';

  const user = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  }, []);
  const currentUserId = user?._id || '';
  const token = localStorage.getItem('token');

  const [useMock, setUseMock] = useState(USE_MOCK_CHAT || mockQuery);
  const [loadingConvs, setLoadingConvs] = useState(Boolean(token || USE_MOCK_CHAT || mockQuery));
  const [searchQuery, setSearchQuery] = useState('');
  const [showMediaOnly, setShowMediaOnly] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);

  const {
    connectionStatus,
    conversations,
    selectedPeerId,
    messagesByConv,
    paginationByConv,
    pendingQueue
  } = useSelector((state) => state.chat);

  const selectedPeer = useMemo(
    () => conversations.find((c) => c._id === selectedPeerId) || null,
    [conversations, selectedPeerId]
  );

  const activeConvId = useMock
    ? selectedPeer?._id || ''
    : user?._id && selectedPeer?._id
      ? getConvId(user._id, selectedPeer._id)
      : '';

  const messages = messagesByConv[activeConvId] || [];
  const pagination = paginationByConv[activeConvId] || { nextCursor: null, hasMore: false, loading: false, loadingMore: false };

  const typingTimerRef = useRef(null);
  const selectedPeerIdRef = useRef(selectedPeerId);
  const pendingQueueRef = useRef(pendingQueue);

  useEffect(() => {
    selectedPeerIdRef.current = selectedPeerId;
  }, [selectedPeerId]);

  useEffect(() => {
    pendingQueueRef.current = pendingQueue;
  }, [pendingQueue]);

  useEffect(() => {
    if (!useMock && (!user || !token)) {
      navigate('/login');
    }
  }, [useMock, user, token, navigate]);

  const sendWithAck = (socket, payload, convId) => {
    if (!socket?.connected) {
      dispatch(enqueuePendingMessage({ tempId: payload.tempId, convId, payload }));
      return;
    }
    socket.emit('message:send', payload, (ack) => {
      if (ack?.ok && ack.message) {
        dispatch(confirmMessageSent({ conversationId: convId, tempId: payload.tempId, message: ack.message }));
      } else {
        dispatch(markMessageFailed({ conversationId: convId, tempId: payload.tempId }));
      }
    });
  };

  // Initialize authenticated singleton socket + Redux listeners
  useEffect(() => {
    if (useMock || !currentUserId || !token) return undefined;
    const socket = initSocket(token);
    if (!socket) return undefined;

    const flushQueue = () => {
      pendingQueueRef.current.forEach(({ tempId, convId, payload }) => {
        socket.emit('message:send', payload, (ack) => {
          if (ack?.ok && ack.message) {
            dispatch(confirmMessageSent({ conversationId: convId, tempId, message: ack.message }));
          } else {
            dispatch(removePendingMessage(tempId));
            dispatch(markMessageFailed({ conversationId: convId, tempId }));
          }
        });
      });
    };

    const unbind = bindChatSocketListeners({
      socket,
      dispatch,
      currentUserId,
      getSelectedPeerId: () => selectedPeerIdRef.current,
      onReconnectFlush: flushQueue
    });

    return () => {
      unbind();
    };
  }, [useMock, currentUserId, token, dispatch]);

  // Fetch conversations
  useEffect(() => {
    if (useMock) {
      const timer = setTimeout(() => {
        dispatch(setConversations(MOCK_CONVERSATIONS));
        dispatch(selectPeer(MOCK_CONVERSATIONS[0]._id));
        setLoadingConvs(false);
      }, 300);
      return () => clearTimeout(timer);
    }

    if (!token) return undefined;
    axios
      .get(`${API_URL}/api/chat/conversations`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        dispatch(setConversations(list));
        if (initialReceiverId) {
          if (!list.some((c) => c._id === initialReceiverId)) {
            dispatch(upsertConversationPeer({
              _id: initialReceiverId,
              conversationId: getConvId(currentUserId, initialReceiverId),
              name: initialReceiverName || 'Consultation Peer',
              role: 'lawyer',
              unreadCount: 0,
              lastMessage: null
            }));
          }
          dispatch(selectPeer(initialReceiverId));
        } else if (window.innerWidth > 768 && list.length > 0 && !selectedPeerIdRef.current) {
          dispatch(selectPeer(list[0]._id));
        }
      })
      .catch((err) => console.error('Load conversations error:', err))
      .finally(() => setLoadingConvs(false));
    return undefined;
  }, [useMock, token, initialReceiverId, initialReceiverName, currentUserId, dispatch]);

  const activePeerId = selectedPeer?._id || '';

  // Fetch initial messages (newest-first cursor API -> reverse to chronological display)
  useEffect(() => {
    if (!activePeerId || !activeConvId) return;

    if (useMock) {
      dispatch(setInitialMessages({
        conversationId: activeConvId,
        messages: MOCK_MESSAGES_BY_PEER[activePeerId] || [],
        hasMore: false
      }));
      return;
    }

    dispatch(setPaginationState({ conversationId: activeConvId, loading: true }));
    axios
      .get(`${API_URL}/api/chat/${activeConvId}?limit=${PAGE_LIMIT}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then((res) => {
        const newestFirst = Array.isArray(res.data?.messages) ? res.data.messages : [];
        dispatch(setInitialMessages({
          conversationId: activeConvId,
          messages: [...newestFirst].reverse(),
          nextCursor: res.data?.nextCursor,
          hasMore: Boolean(res.data?.hasMore)
        }));
        initSocket(token)?.emit('message:read', { conversationId: activeConvId, peerId: activePeerId });
      })
      .catch((err) => {
        console.error('Fetch history error:', err);
        dispatch(setPaginationState({ conversationId: activeConvId, loading: false }));
      });
  }, [activePeerId, activeConvId, useMock, token, dispatch]);

  const loadOlderMessages = () => {
    if (useMock || !activeConvId || !pagination.hasMore || pagination.loadingMore || !pagination.nextCursor) return;
    dispatch(setPaginationState({ conversationId: activeConvId, loadingMore: true }));
    axios
      .get(`${API_URL}/api/chat/${activeConvId}?cursor=${encodeURIComponent(pagination.nextCursor)}&limit=${PAGE_LIMIT}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then((res) => {
        const newestFirst = Array.isArray(res.data?.messages) ? res.data.messages : [];
        dispatch(prependOlderMessages({
          conversationId: activeConvId,
          messages: [...newestFirst].reverse(),
          nextCursor: res.data?.nextCursor,
          hasMore: Boolean(res.data?.hasMore)
        }));
      })
      .catch((err) => {
        console.error('Pagination error:', err);
        dispatch(setPaginationState({ conversationId: activeConvId, loadingMore: false }));
      });
  };

  const decryptForPeer = (msgObj, peerId) => {
    const raw = msgObj?.text ?? msgObj?.message ?? '';
    if (!raw) return '';
    if (useMock || !user?._id || !peerId) return raw;
    if (msgObj?.type === 'call' || (msgObj?.isE2EE === false && msgObj?.isEncrypted === false)) {
      return raw;
    }
    return decryptMessage(raw, generateRoomKey(user._id, peerId));
  };

  const handleSend = async ({ text, files }) => {
    if (!selectedPeer || !activeConvId) return;
    const myId = useMock ? 'me' : user._id;
    const key = useMock ? '' : generateRoomKey(user._id, selectedPeer._id);

    let uploadedAttachments = [];
    if (files.length > 0) {
      if (useMock) {
        uploadedAttachments = files.map((f) => ({ url: URL.createObjectURL(f), name: f.name, mimeType: f.type }));
      } else {
        const label = files.length > 1 ? `Uploading ${files.length} files...` : `Uploading ${files[0].name}...`;
        const progressByFile = new Array(files.length).fill(0);
        const totalSize = files.reduce((sum, f) => sum + (f.size || 1), 0);
        setUploadProgress({ percent: 0, label });

        try {
          uploadedAttachments = await Promise.all(
            files.map(async (f, index) => {
              const fd = new FormData();
              fd.append('file', f);
              const res = await axios.post(`${API_URL}/api/chat/upload`, fd, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
                onUploadProgress: (evt) => {
                  const loaded = Math.min(f.size || 1, evt.loaded || 0);
                  progressByFile[index] = evt.total ? (loaded / evt.total) * (f.size || 1) : loaded;
                  const totalLoaded = progressByFile.reduce((acc, v) => acc + v, 0);
                  const percent = Math.min(99, Math.round((totalLoaded / totalSize) * 100));
                  setUploadProgress({ percent, label });
                }
              });
              progressByFile[index] = f.size || 1;
              return { url: res.data.fileUrl, name: res.data.fileName, mimeType: res.data.fileType, size: res.data.size };
            })
          );
          setUploadProgress({ percent: 100, label });
        } catch (err) {
          toast?.addToast({
            title: 'Upload failed',
            body: err.response?.data?.message || err.message || 'Unable to upload attachments.',
            variant: 'error'
          });
          setUploadProgress(null);
          return;
        } finally {
          setUploadProgress(null);
        }
      }
    }

    const type = uploadedAttachments.length > 0 ? 'attachments' : 'text';
    const plain = text || (uploadedAttachments.length > 0 ? 'Shared attachments:' : '');
    const encryptedText = useMock ? plain : encryptMessage(plain, key);
    const tempId = `tmp-${Date.now()}`;

    const optimistic = {
      _id: tempId,
      tempId,
      conversationId: activeConvId,
      sender: myId,
      senderId: myId,
      receiver: selectedPeer._id,
      type,
      message: encryptedText,
      text: encryptedText,
      attachments: uploadedAttachments,
      isE2EE: !useMock,
      status: 'sent',
      createdAt: new Date().toISOString()
    };

    dispatch(addOptimisticMessage({ conversationId: activeConvId, message: optimistic }));
    if (useMock) {
      dispatch(confirmMessageSent({ conversationId: activeConvId, tempId, message: { ...optimistic, status: 'read' } }));
      return;
    }

    sendWithAck(initSocket(token), {
      to: selectedPeer._id,
      text: encryptedText,
      type,
      attachments: uploadedAttachments,
      isE2EE: true,
      tempId
    }, activeConvId);
  };

  const handleSendVoice = async (audioBlob, durationSec) => {
    if (!selectedPeer || !activeConvId) return;
    const myId = useMock ? 'me' : user._id;
    let audioUrl = URL.createObjectURL(audioBlob);

    if (!useMock) {
      setUploadProgress({ percent: 0, label: 'Uploading voice note...' });
      try {
        const fd = new FormData();
        fd.append('file', new File([audioBlob], `voice-${Date.now()}.webm`, { type: 'audio/webm' }));
        const res = await axios.post(`${API_URL}/api/chat/upload`, fd, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress({
                percent: Math.min(100, Math.round((evt.loaded / evt.total) * 100)),
                label: 'Uploading voice note...'
              });
            }
          }
        });
        audioUrl = res.data.fileUrl;
      } catch (err) {
        toast?.addToast({
          title: 'Voice upload failed',
          body: err.response?.data?.message || err.message || 'Unable to upload voice note.',
          variant: 'error'
        });
        setUploadProgress(null);
        return;
      } finally {
        setUploadProgress(null);
      }
    }

    const tempId = `tmp-voice-${Date.now()}`;
    const encryptedLabel = useMock ? 'Voice note' : encryptMessage('Voice note', generateRoomKey(user._id, selectedPeer._id));
    const optimistic = {
      _id: tempId,
      tempId,
      conversationId: activeConvId,
      sender: myId,
      senderId: myId,
      receiver: selectedPeer._id,
      type: 'voice',
      message: encryptedLabel,
      text: encryptedLabel,
      audioUrl,
      duration: durationSec,
      isE2EE: !useMock,
      status: 'sent',
      createdAt: new Date().toISOString()
    };

    dispatch(addOptimisticMessage({ conversationId: activeConvId, message: optimistic }));
    if (useMock) {
      dispatch(confirmMessageSent({ conversationId: activeConvId, tempId, message: { ...optimistic, status: 'read' } }));
      return;
    }

    sendWithAck(initSocket(token), {
      to: selectedPeer._id,
      text: encryptedLabel,
      type: 'voice',
      audioUrl,
      duration: durationSec,
      isE2EE: true,
      tempId
    }, activeConvId);
  };

  const handleTyping = (isTyping) => {
    if (useMock || !selectedPeer) return;
    const socket = initSocket(token);
    socket?.emit('typing', { to: selectedPeer._id, isTyping });
    clearTimeout(typingTimerRef.current);
    if (isTyping) {
      typingTimerRef.current = setTimeout(() => {
        socket?.emit('typing', { to: selectedPeer._id, isTyping: false });
      }, 1500);
    }
  };

  const startCall = (callType) => {
    if (!selectedPeer) return;
    if (useMock) {
      alert(`Demo Mode: ${callType.toUpperCase()} WebRTC call would launch with ${selectedPeer.name}.`);
      return;
    }
    startWebRtcCall({
      to: selectedPeer._id,
      peerName: selectedPeer.name,
      callType
    });
  };

  const handleAppointmentAction = async (appointmentId, status) => {
    if (!useMock && appointmentId) {
      await axios.put(`${API_URL}/api/appointments/status/${appointmentId}`, { status }, {
        headers: { Authorization: `Bearer ${token}` }
      }).catch((e) => console.error(e));
    }
    dispatch(updateAppointmentStatusInChat({ conversationId: activeConvId, appointmentId, status }));
  };

  const filteredConvs = conversations.filter((c) =>
    (c.name || '').toLowerCase().includes(searchQuery.toLowerCase())
  );
  const visibleMessages = showMediaOnly
    ? messages.filter((m) => m.type === 'attachments' || m.attachments?.length > 0)
    : messages;

  return (
    <ChatLayout
      hasActiveConversation={Boolean(selectedPeer)}
      rail={<IconRail activeTab="messages" user={user} onNavigate={navigate} />}
      mobileNav={<IconRail activeTab="messages" user={user} onNavigate={navigate} mobile />}
      sidebar={
        <ConversationList
          conversations={filteredConvs}
          selectedId={selectedPeer?._id || null}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelect={(conv) => {
            setShowMediaOnly(false);
            dispatch(selectPeer(conv._id));
          }}
          loading={loadingConvs}
          formatPreview={(lastMsg, peerId) => decryptForPeer(lastMsg, peerId)}
          useMock={useMock}
          onToggleMock={() => {
            setLoadingConvs(true);
            setShowMediaOnly(false);
            setUseMock((v) => !v);
          }}
        />
      }
      main={
        <main className="lr-chat-main" aria-label="Active chat">
          {!useMock && (connectionStatus === 'connecting' || connectionStatus === 'reconnecting') && (
            <div className="lr-conn-banner" role="status">
              <WifiOff size={15} />
              <span>
                {connectionStatus === 'connecting'
                  ? 'Connecting to real-time server...'
                  : 'Reconnecting to server (waking up may take up to ~50s)...'}
              </span>
            </div>
          )}

          {selectedPeer && (
            <ChatHeader
              peer={selectedPeer}
              onBack={() => dispatch(selectPeer(null))}
              onTogglePin={() => dispatch(togglePinConversation(selectedPeer._id))}
              mediaActive={showMediaOnly}
              onOpenMedia={() => setShowMediaOnly((v) => !v)}
              onOpenDocs={() => navigate(user?.role === 'lawyer' ? '/lawyer-dashboard' : '/user-dashboard')}
              onStartVoiceCall={() => startCall('audio')}
              onStartVideoCall={() => startCall('video')}
            />
          )}

          <MessageList
            messages={visibleMessages}
            currentUserId={useMock ? 'me' : user?._id || ''}
            peer={selectedPeer}
            loading={pagination.loading}
            loadingMore={pagination.loadingMore}
            hasMore={pagination.hasMore}
            onLoadMore={loadOlderMessages}
            isPeerTyping={Boolean(selectedPeer?.isTyping)}
            decryptText={(msg) => decryptForPeer(msg, selectedPeer?._id)}
            isLawyer={user?.role === 'lawyer'}
            onAppointmentAction={handleAppointmentAction}
            onRetry={(failedMsg) =>
              sendWithAck(initSocket(token), {
                to: selectedPeer._id,
                text: failedMsg.text || failedMsg.message,
                type: failedMsg.type,
                attachments: failedMsg.attachments,
                audioUrl: failedMsg.audioUrl,
                duration: failedMsg.duration,
                isE2EE: failedMsg.isE2EE,
                tempId: failedMsg.tempId || failedMsg._id
              }, activeConvId)
            }
          />

          {selectedPeer && (
            <Composer
              onSend={handleSend}
              onSendVoice={handleSendVoice}
              onTyping={handleTyping}
              disabled={!selectedPeer}
              uploadProgress={uploadProgress}
            />
          )}
        </main>
      }
    />
  );
};

export default ChatPage;
