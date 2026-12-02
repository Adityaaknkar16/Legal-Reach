import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import io from 'socket.io-client';
import { generateRoomKey, encryptMessage, decryptMessage } from '../utils/cryptoUtils';
import { USE_MOCK_CHAT, MOCK_CONVERSATIONS, MOCK_MESSAGES_BY_PEER } from '../data/mockChatData';
import ChatLayout from '../components/chat/ChatLayout';
import IconRail from '../components/chat/IconRail';
import ConversationList from '../components/chat/ConversationList';
import ChatHeader from '../components/chat/ChatHeader';
import MessageList from '../components/chat/MessageList';
import Composer from '../components/chat/Composer';
import './ChatPage.css';

const API_BASE = 'http://localhost:3000';
const PAGE_LIMIT = 30;

const ChatPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialReceiverId = searchParams.get('receiverId');
  const initialReceiverName = searchParams.get('receiverName');
  const mockQuery = searchParams.get('mock') === 'true';

  const user = useMemo(() => JSON.parse(localStorage.getItem('user') || 'null'), []);
  const token = localStorage.getItem('token');

  const [useMock, setUseMock] = useState(USE_MOCK_CHAT || mockQuery);
  const [conversations, setConversations] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [messages, setMessages] = useState([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [showMediaOnly, setShowMediaOnly] = useState(false);

  const socketRef = useRef(null);
  const typingTimerRef = useRef(null);
  const selectedPeerRef = useRef(null);
  selectedPeerRef.current = selectedPeer;

  useEffect(() => {
    if (!useMock && (!user || !token)) {
      navigate('/login');
    }
  }, [useMock, user, token, navigate]);

  // Initialize Socket.io connection in live mode
  useEffect(() => {
    if (useMock || !user?._id || !token) return undefined;

    const socket = io(API_BASE, { auth: { token } });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join_room', user._id);
    });

    socket.on('online_users', (onlineIds) => {
      const onlineSet = new Set(onlineIds);
      setConversations((prev) => prev.map((c) => ({ ...c, online: onlineSet.has(c._id) })));
      setSelectedPeer((prev) => (prev ? { ...prev, online: onlineSet.has(prev._id) } : prev));
    });

    socket.on('user_status', ({ userId, online, lastSeen }) => {
      setConversations((prev) =>
        prev.map((c) => (c._id === userId ? { ...c, online, lastSeen: lastSeen || c.lastSeen } : c))
      );
      setSelectedPeer((prev) =>
        prev && prev._id === userId ? { ...prev, online, lastSeen: lastSeen || prev.lastSeen } : prev
      );
    });

    socket.on('typing_start', ({ senderId }) => {
      setConversations((prev) => prev.map((c) => (c._id === senderId ? { ...c, isTyping: true } : c)));
    });

    socket.on('typing_stop', ({ senderId }) => {
      setConversations((prev) => prev.map((c) => (c._id === senderId ? { ...c, isTyping: false } : c)));
    });

    socket.on('messages_read', ({ readerId }) => {
      setMessages((prev) => prev.map((m) => (m.receiver === readerId ? { ...m, status: 'read' } : m)));
      setConversations((prev) =>
        prev.map((c) => (c._id === readerId && c.lastMessage ? { ...c, lastMessage: { ...c.lastMessage, status: 'read' } } : c))
      );
    });

    socket.on('receive_message', (incoming) => {
      const senderId = (incoming.senderId || incoming.sender || '').toString();
      const activePeer = selectedPeerRef.current;

      setConversations((prev) =>
        prev.map((c) =>
          c._id === senderId
            ? {
                ...c,
                lastMessage: incoming,
                unreadCount: activePeer?._id === senderId ? 0 : (c.unreadCount || 0) + 1
              }
            : c
        )
      );

      if (activePeer && senderId === activePeer._id) {
        setMessages((prev) => [...prev, incoming]);
        socket.emit('mark_read', { senderId, receiverId: user._id });
      }
    });

    socket.on('incoming_call_notification', (data) => {
      const accept = window.confirm(`${data.callerName} is calling you (${data.callType}). Accept?`);
      if (accept) {
        navigate(`/voice-call?roomId=${data.roomId}&userName=${encodeURIComponent(user.name)}&callType=${data.callType}`);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [useMock, user?._id, token, navigate]);

  // Load conversations
  useEffect(() => {
    if (useMock) {
      setLoadingConvs(true);
      const timer = setTimeout(() => {
        setConversations(MOCK_CONVERSATIONS);
        setSelectedPeer(MOCK_CONVERSATIONS[0]);
        setLoadingConvs(false);
      }, 350);
      return () => clearTimeout(timer);
    }

    if (!token) return undefined;
    setLoadingConvs(true);
    axios
      .get(`${API_BASE}/api/chat/conversations`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => {
        let list = Array.isArray(res.data) ? res.data : [];
        if (initialReceiverId && !list.some((c) => c._id === initialReceiverId)) {
          list = [
            {
              _id: initialReceiverId,
              name: initialReceiverName || 'Consultation Peer',
              role: 'lawyer',
              online: false,
              unreadCount: 0,
              lastMessage: null
            },
            ...list
          ];
        }
        setConversations(list);
        if (initialReceiverId) {
          const match = list.find((c) => c._id === initialReceiverId);
          if (match) setSelectedPeer(match);
        } else if (window.innerWidth > 768 && list.length > 0) {
          setSelectedPeer(list[0]);
        }
      })
      .catch((err) => console.error('Load conversations error:', err))
      .finally(() => setLoadingConvs(false));
    return undefined;
  }, [useMock, token, initialReceiverId, initialReceiverName]);

  // Load messages when selectedPeer changes
  useEffect(() => {
    if (!selectedPeer) {
      setMessages([]);
      return;
    }
    setShowMediaOnly(false);

    if (useMock) {
      setLoadingMsgs(true);
      const timer = setTimeout(() => {
        setMessages(MOCK_MESSAGES_BY_PEER[selectedPeer._id] || []);
        setHasMore(false);
        setPage(1);
        setLoadingMsgs(false);
        setConversations((prev) => prev.map((c) => (c._id === selectedPeer._id ? { ...c, unreadCount: 0 } : c)));
      }, 250);
      return () => clearTimeout(timer);
    }

    setLoadingMsgs(true);
    setPage(1);
    axios
      .get(`${API_BASE}/api/chat/history/${selectedPeer._id}?page=1&limit=${PAGE_LIMIT}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then((res) => {
        const list = Array.isArray(res.data?.messages) ? res.data.messages : Array.isArray(res.data) ? res.data : [];
        setMessages(list);
        setHasMore(Boolean(res.data?.hasMore));
        setConversations((prev) => prev.map((c) => (c._id === selectedPeer._id ? { ...c, unreadCount: 0 } : c)));
        socketRef.current?.emit('mark_read', { senderId: selectedPeer._id, receiverId: user._id });
      })
      .catch((err) => console.error('Fetch history error:', err))
      .finally(() => setLoadingMsgs(false));
    return undefined;
  }, [selectedPeer?._id, useMock, token, user?._id]);

  const loadOlderMessages = () => {
    if (useMock || !selectedPeer || !hasMore || loadingMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    axios
      .get(`${API_BASE}/api/chat/history/${selectedPeer._id}?page=${nextPage}&limit=${PAGE_LIMIT}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      .then((res) => {
        const older = Array.isArray(res.data?.messages) ? res.data.messages : [];
        setMessages((prev) => [...older, ...prev]);
        setPage(nextPage);
        setHasMore(Boolean(res.data?.hasMore));
      })
      .catch((err) => console.error('Pagination error:', err))
      .finally(() => setLoadingMore(false));
  };

  const decryptForPeer = (msgObj, peerId) => {
    const raw = msgObj?.text ?? msgObj?.message ?? '';
    if (!raw) return '';
    if (useMock || !user?._id || !peerId) return raw;
    return decryptMessage(raw, generateRoomKey(user._id, peerId));
  };

  const emitWithAck = (payload) => {
    if (useMock) {
      setMessages((prev) => prev.map((m) => (m.tempId === payload.tempId ? { ...m, status: 'read', sendFailed: false } : m)));
      return;
    }

    if (!socketRef.current?.connected) {
      setMessages((prev) => prev.map((m) => (m.tempId === payload.tempId ? { ...m, sendFailed: true } : m)));
      return;
    }

    socketRef.current.emit('send_message', payload, (ack) => {
      if (ack?.ok && ack.message) {
        setMessages((prev) => prev.map((m) => (m.tempId === payload.tempId ? ack.message : m)));
      } else {
        setMessages((prev) => prev.map((m) => (m.tempId === payload.tempId ? { ...m, sendFailed: true } : m)));
      }
    });
  };

  const handleSend = async ({ text, files }) => {
    if (!selectedPeer) return;
    const myId = useMock ? 'me' : user._id;
    const key = useMock ? '' : generateRoomKey(user._id, selectedPeer._id);
    let uploadedAttachments = [];

    if (files.length > 0) {
      if (useMock) {
        uploadedAttachments = files.map((f) => ({
          url: URL.createObjectURL(f),
          name: f.name,
          mimeType: f.type
        }));
      } else {
        uploadedAttachments = await Promise.all(
          files.map(async (f) => {
            const fd = new FormData();
            fd.append('file', f);
            const res = await axios.post(`${API_BASE}/api/chat/upload`, fd, {
              headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
            });
            return { url: res.data.fileUrl, name: res.data.fileName, mimeType: res.data.fileType };
          })
        );
      }
    }

    const type = uploadedAttachments.length > 0 ? 'attachments' : 'text';
    const plain = text || (uploadedAttachments.length > 0 ? 'Shared attachments:' : '');
    const encryptedText = useMock ? plain : encryptMessage(plain, key);
    const tempId = `tmp-${Date.now()}`;

    const optimistic = {
      _id: tempId,
      tempId,
      sender: myId,
      senderId: myId,
      receiver: selectedPeer._id,
      type,
      message: encryptedText,
      text: encryptedText,
      attachments: uploadedAttachments,
      fileUrl: uploadedAttachments[0]?.url || null,
      fileName: uploadedAttachments[0]?.name || null,
      fileType: uploadedAttachments[0]?.mimeType || null,
      isE2EE: !useMock,
      status: 'sent',
      createdAt: new Date().toISOString()
    };

    setMessages((prev) => [...prev, optimistic]);
    setConversations((prev) =>
      prev.map((c) => (c._id === selectedPeer._id ? { ...c, lastMessage: optimistic } : c))
    );
    emitWithAck(optimistic);
  };

  const handleSendVoice = async (audioBlob, durationSec) => {
    if (!selectedPeer) return;
    const myId = useMock ? 'me' : user._id;
    let audioUrl = URL.createObjectURL(audioBlob);

    if (!useMock) {
      const fd = new FormData();
      fd.append('file', new File([audioBlob], `voice-${Date.now()}.webm`, { type: 'audio/webm' }));
      const res = await axios.post(`${API_BASE}/api/chat/upload`, fd, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
      });
      audioUrl = res.data.fileUrl;
    }

    const tempId = `tmp-voice-${Date.now()}`;
    const optimistic = {
      _id: tempId,
      tempId,
      sender: myId,
      senderId: myId,
      receiver: selectedPeer._id,
      type: 'voice',
      message: useMock ? 'Voice note' : encryptMessage('Voice note', generateRoomKey(user._id, selectedPeer._id)),
      audioUrl,
      duration: durationSec,
      isE2EE: !useMock,
      status: 'sent',
      createdAt: new Date().toISOString()
    };

    setMessages((prev) => [...prev, optimistic]);
    emitWithAck(optimistic);
  };

  const handleTyping = (active) => {
    if (useMock || !selectedPeer || !socketRef.current) return;
    socketRef.current.emit(active ? 'typing_start' : 'typing_stop', {
      senderId: user._id,
      receiverId: selectedPeer._id
    });
    clearTimeout(typingTimerRef.current);
    if (active) {
      typingTimerRef.current = setTimeout(() => {
        socketRef.current?.emit('typing_stop', { senderId: user._id, receiverId: selectedPeer._id });
      }, 2500);
    }
  };

  const startCall = (callType) => {
    if (!selectedPeer) return;
    if (useMock) {
      alert(`Demo Mode: ${callType.toUpperCase()} ZEGOCLOUD call would launch with ${selectedPeer.name}.`);
      return;
    }
    const roomId = `${callType}_${user._id}_${selectedPeer._id}_${Date.now()}`;
    socketRef.current?.emit('notify_call', {
      callerId: user._id,
      receiverId: selectedPeer._id,
      callerName: user.name,
      roomId,
      callType
    });
    setTimeout(() => {
      navigate(`/voice-call?roomId=${roomId}&receiverId=${selectedPeer._id}&userName=${encodeURIComponent(user.name)}&callType=${callType}`);
    }, 300);
  };

  const handleAppointmentAction = async (appointmentId, status) => {
    if (!useMock && appointmentId) {
      await axios.put(`${API_BASE}/api/appointments/status/${appointmentId}`, { status }, {
        headers: { Authorization: `Bearer ${token}` }
      }).catch((e) => console.error(e));
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.appointmentData?.appointmentId === appointmentId
          ? { ...m, appointmentData: { ...m.appointmentData, status } }
          : m
      )
    );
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
          onSelect={(conv) => setSelectedPeer(conv)}
          loading={loadingConvs}
          formatPreview={(lastMsg, peerId) => decryptForPeer(lastMsg, peerId)}
          useMock={useMock}
          onToggleMock={() => setUseMock((v) => !v)}
        />
      }
      main={
        <main className="lr-chat-main" aria-label="Active chat">
          {selectedPeer && (
            <ChatHeader
              peer={selectedPeer}
              onBack={() => setSelectedPeer(null)}
              onTogglePin={() => {
                setConversations((prev) =>
                  prev.map((c) => (c._id === selectedPeer._id ? { ...c, pinned: !c.pinned } : c))
                );
                setSelectedPeer((prev) => (prev ? { ...prev, pinned: !prev.pinned } : prev));
              }}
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
            loading={loadingMsgs}
            loadingMore={loadingMore}
            hasMore={hasMore}
            onLoadMore={loadOlderMessages}
            isPeerTyping={Boolean(conversations.find((c) => c._id === selectedPeer?._id)?.isTyping)}
            decryptText={(msg) => decryptForPeer(msg, selectedPeer?._id)}
            isLawyer={user?.role === 'lawyer'}
            onAppointmentAction={handleAppointmentAction}
            onRetry={(failedMsg) => emitWithAck({ ...failedMsg, sendFailed: false })}
          />

          {selectedPeer && (
            <Composer
              onSend={handleSend}
              onSendVoice={handleSendVoice}
              onTyping={handleTyping}
              disabled={!selectedPeer}
            />
          )}
        </main>
      }
    />
  );
};

export default ChatPage;
