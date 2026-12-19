import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import { WifiOff, RotateCw } from 'lucide-react';
import { API_URL } from '../config/env';
import { initSocket, manualRetrySocket } from '../utils/socket';
import { bindChatSocketListeners, canMarkConversationRead } from '../utils/socketListeners';
import { getSocketBannerInfo } from '../state';
import { useCall } from '../context/useCall';
import { useToast } from '../context/useToast';
import { StairsLoader } from '../components/Skeleton';
import {
  decryptChatPayload,
  decryptMessage,
  encryptChatPayload,
  encryptFileForE2EE,
  ensureChatEnvironment,
  ensureE2eeIdentity,
  generateRoomKey,
  parseDecryptedChatEnvelope,
  rotateChatEnvironment
} from '../utils/cryptoUtils';
import { USE_MOCK_CHAT, MOCK_CONVERSATIONS, MOCK_MESSAGES_BY_PEER } from '../data/mockChatData';
import {
  socketTransition,
  setConversations,
  upsertConversationPeer,
  selectPeer,
  togglePinConversation,
  setConversationArchived,
  setInitialMessages,
  prependOlderMessages,
  setPaginationState,
  addOptimisticMessage,
  markMessageRetrying,
  confirmMessageSent,
  markMessageFailed,
  removeMessageById,
  restoreMessageAt,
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
const ACK_TIMEOUT_MS = 15000;
const getConvId = (a, b) => [String(a), String(b)].sort().join('_');

const emitWithAckTimeout = (socket, payload, onResult, timeoutMs = ACK_TIMEOUT_MS) => {
  let settled = false;
  const timerId = window.setTimeout(() => {
    if (settled) return;
    settled = true;
    onResult(null);
  }, timeoutMs);

  socket.emit('message:send', payload, (ack) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timerId);
    onResult(ack);
  });
};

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
  const [convError, setConvError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [showMediaOnly, setShowMediaOnly] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [decryptedMap, setDecryptedMap] = useState({});
  const [chatEnvByPeer, setChatEnvByPeer] = useState({});
  const [rotatingEnv, setRotatingEnv] = useState(false);
  const decryptedMapRef = useRef({});
  const isSelfTypingRef = useRef(false);

  const {
    socketState,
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

  const messages = useMemo(
    () => messagesByConv[activeConvId] || [],
    [messagesByConv, activeConvId]
  );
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
    } else if (!useMock && currentUserId && token) {
      ensureE2eeIdentity(currentUserId, token).catch(() => {});
    }
  }, [useMock, user, currentUserId, token, navigate]);

  // Sync per-chat isolated cryptographic environment whenever active peer changes
  useEffect(() => {
    if (useMock || !currentUserId || !selectedPeerId || !token) return undefined;
    let cancelled = false;
    ensureChatEnvironment(currentUserId, selectedPeerId, token, { forceRefresh: true })
      .then((env) => {
        if (cancelled || !env) return;
        setChatEnvByPeer((prev) => ({ ...prev, [selectedPeerId]: env }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [useMock, currentUserId, selectedPeerId, token]);

  const sendWithAck = (socket, payload, convId) => {
    if (!socket?.connected) {
      dispatch(enqueuePendingMessage({ tempId: payload.tempId, convId, payload }));
      return;
    }
    emitWithAckTimeout(socket, payload, (ack) => {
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
      if (!socket.connected) return;
      pendingQueueRef.current.forEach(({ tempId, convId, payload }) => {
        emitWithAckTimeout(socket, payload, (ack) => {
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
        setConvError('');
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
          const firstActive = list.find((c) => !c.archived) || list[0];
          if (firstActive) dispatch(selectPeer(firstActive._id));
        }
      })
      .catch((err) => {
        console.error('Load conversations error:', err);
        setConvError('Unable to load conversations. Check your connection and retry.');
      })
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
        if (canMarkConversationRead()) {
          initSocket(token)?.emit('message:read', { conversationId: activeConvId, peerId: activePeerId });
        }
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

  // Asynchronously decrypt per-chat isolated E2EE:v3 and ECDH E2EE:v2 messages and previews
  useEffect(() => {
    if (useMock || !currentUserId || !token) return undefined;

    const pendingItems = [];
    const queuedRaw = new Set();

    const queueIfNeeded = (raw, peerId, peerObj) => {
      if (
        !raw ||
        typeof raw !== 'string' ||
        (!raw.startsWith('E2EE:v3:') && !raw.startsWith('E2EE:v2:'))
      ) {
        return;
      }
      if (decryptedMapRef.current[raw] || queuedRaw.has(raw)) return;
      queuedRaw.add(raw);
      pendingItems.push({ raw, peerId, peerObj });
    };

    conversations.forEach((conv) => {
      if (conv?.lastMessage && conv?._id) {
        const raw = conv.lastMessage.text ?? conv.lastMessage.message ?? '';
        queueIfNeeded(raw, conv._id, conv);
      }
    });

    if (selectedPeer?._id) {
      messages.forEach((msg) => {
        if (msg?.type === 'call') return;
        const raw = msg?.text ?? msg?.message ?? '';
        queueIfNeeded(raw, selectedPeer._id, selectedPeer);
      });
    }

    if (pendingItems.length === 0) return undefined;

    let cancelled = false;
    Promise.all(
      pendingItems.map(async ({ raw, peerId, peerObj }) => {
        const res = await decryptChatPayload(raw, currentUserId, peerId, peerObj, token);
        return { raw, res };
      })
    ).then((results) => {
      if (cancelled) return;
      const updates = {};
      results.forEach(({ raw, res }) => {
        if (res) {
          updates[raw] = res;
          decryptedMapRef.current[raw] = res;
        }
      });
      if (Object.keys(updates).length > 0) {
        setDecryptedMap((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [useMock, currentUserId, token, conversations, messages, selectedPeer]);

  const resolveMessageForPeer = (msgObj, peerId) => {
    const raw = msgObj?.text ?? msgObj?.message ?? '';
    if (!raw) {
      return {
        text: '',
        attachments: msgObj?.attachments || [],
        audioUrl: msgObj?.audioUrl || null,
        audioKey: null,
        audioMimeType: 'audio/webm'
      };
    }
    if (useMock || !user?._id || !peerId) {
      return {
        text: raw,
        attachments: msgObj?.attachments || [],
        audioUrl: msgObj?.audioUrl || null,
        audioKey: null,
        audioMimeType: 'audio/webm'
      };
    }
    if (msgObj?.type === 'call' || (msgObj?.isE2EE === false && msgObj?.isEncrypted === false)) {
      return {
        text: raw,
        attachments: msgObj?.attachments || [],
        audioUrl: msgObj?.audioUrl || null,
        audioKey: null,
        audioMimeType: 'audio/webm'
      };
    }

    let parsed = null;
    if (raw.startsWith('E2EE:v3:') || raw.startsWith('E2EE:v2:')) {
      parsed = decryptedMap[raw] || decryptedMapRef.current[raw] || { text: 'Decrypting message...', files: null, audio: null };
    } else if (raw.startsWith('E2EE:v1:')) {
      parsed = parseDecryptedChatEnvelope(decryptMessage(raw, generateRoomKey(user._id, peerId)));
    } else {
      parsed = parseDecryptedChatEnvelope(raw);
    }

    const resolvedAttachments =
      Array.isArray(parsed.files) && parsed.files.length > 0
        ? parsed.files.map((f) => ({
            url: f.url,
            name: f.name,
            mimeType: f.mimeType,
            size: f.size,
            e2eeKey: f.key
          }))
        : msgObj?.attachments || [];

    return {
      text: parsed.text || '',
      attachments: resolvedAttachments,
      audioUrl: parsed.audio?.url || msgObj?.audioUrl || null,
      audioKey: parsed.audio?.key || null,
      audioMimeType: parsed.audio?.mimeType || 'audio/webm'
    };
  };

  const handleRotateChatKey = async () => {
    if (useMock || !currentUserId || !selectedPeer?._id || !token || rotatingEnv) return;
    setRotatingEnv(true);
    try {
      const updatedEnv = await rotateChatEnvironment(currentUserId, selectedPeer._id, token);
      if (updatedEnv) {
        setChatEnvByPeer((prev) => ({ ...prev, [selectedPeer._id]: updatedEnv }));
        toast?.addToast?.({
          title: 'Isolated chat key rotated',
          body: `Key v${updatedEnv.keyVersion} (${updatedEnv.envFingerprint}) is now active for this chat.`,
          variant: 'success'
        });
      }
    } catch (err) {
      toast?.addToast?.({
        title: 'Key rotation failed',
        body: err?.message || 'Unable to rotate isolated chat key.',
        variant: 'error'
      });
    } finally {
      setRotatingEnv(false);
    }
  };

  const handleSend = async ({ text, files }) => {
    if (!selectedPeer || !activeConvId) return;
    const myId = useMock ? 'me' : user._id;

    let publicAttachments = [];
    let secretFilesMeta = [];
    if (files.length > 0) {
      if (useMock) {
        publicAttachments = files.map((f) => ({ url: URL.createObjectURL(f), name: f.name, mimeType: f.type }));
      } else {
        const label = files.length > 1 ? `Encrypting & uploading ${files.length} files...` : `Encrypting & uploading ${files[0].name}...`;
        const progressByFile = new Array(files.length).fill(0);
        const totalSize = files.reduce((sum, f) => sum + (f.size || 1), 0);
        setUploadProgress({ percent: 0, label });

        try {
          const uploadedResults = await Promise.all(
            files.map(async (f, index) => {
              const enc = await encryptFileForE2EE(f);
              const fileToSend = enc?.encryptedFile || f;
              const fd = new FormData();
              fd.append('file', fileToSend);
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
              if (enc) {
                return {
                  publicItem: {
                    url: res.data.fileUrl,
                    name: 'Encrypted attachment',
                    mimeType: 'application/octet-stream',
                    size: enc.origSize
                  },
                  secretItem: {
                    url: res.data.fileUrl,
                    key: enc.keyB64,
                    name: enc.origName,
                    mimeType: enc.origMimeType,
                    size: enc.origSize
                  }
                };
              }
              return {
                publicItem: {
                  url: res.data.fileUrl,
                  name: res.data.fileName,
                  mimeType: res.data.fileType,
                  size: res.data.size
                },
                secretItem: null
              };
            })
          );
          publicAttachments = uploadedResults.map((r) => r.publicItem);
          secretFilesMeta = uploadedResults.map((r) => r.secretItem).filter(Boolean);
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

    const type = publicAttachments.length > 0 ? 'attachments' : 'text';
    const plain = text || (publicAttachments.length > 0 ? 'Shared attachments:' : '');
    let encryptedText = plain;
    if (!useMock) {
      const payloadToEncrypt = secretFilesMeta.length > 0
        ? { __lre2ee: 2, text: plain, files: secretFilesMeta }
        : plain;
      const { cipher } = await encryptChatPayload(user._id, selectedPeer._id, payloadToEncrypt, selectedPeer, token);
      encryptedText = cipher;
      const cached = {
        text: plain,
        files: secretFilesMeta.length > 0 ? secretFilesMeta : null,
        audio: null,
        decrypted: true
      };
      decryptedMapRef.current[cipher] = cached;
      setDecryptedMap((prev) => ({ ...prev, [cipher]: cached }));
    }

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
      attachments: publicAttachments,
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
      attachments: publicAttachments,
      isE2EE: true,
      tempId
    }, activeConvId);
  };

  const handleSendVoice = async (audioBlob, durationSec) => {
    if (!selectedPeer || !activeConvId) return;
    const myId = useMock ? 'me' : user._id;
    let audioUrl = URL.createObjectURL(audioBlob);
    let audioSecretMeta = null;

    if (!useMock) {
      setUploadProgress({ percent: 0, label: 'Encrypting & uploading voice note...' });
      try {
        const rawAudioFile = new File([audioBlob], `voice-${Date.now()}.webm`, { type: 'audio/webm' });
        const enc = await encryptFileForE2EE(rawAudioFile);
        const fd = new FormData();
        fd.append('file', enc?.encryptedFile || rawAudioFile);
        const res = await axios.post(`${API_URL}/api/chat/upload`, fd, {
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (evt) => {
            if (evt.total) {
              setUploadProgress({
                percent: Math.min(100, Math.round((evt.loaded / evt.total) * 100)),
                label: 'Encrypting & uploading voice note...'
              });
            }
          }
        });
        audioUrl = res.data.fileUrl;
        if (enc) {
          audioSecretMeta = {
            url: audioUrl,
            key: enc.keyB64,
            mimeType: enc.origMimeType
          };
        }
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
    let encryptedLabel = 'Voice note';
    if (!useMock) {
      const payloadToEncrypt = audioSecretMeta
        ? { __lre2ee: 2, text: 'Voice note', audio: audioSecretMeta }
        : 'Voice note';
      const { cipher } = await encryptChatPayload(user._id, selectedPeer._id, payloadToEncrypt, selectedPeer, token);
      encryptedLabel = cipher;
      const cached = { text: 'Voice note', files: null, audio: audioSecretMeta, decrypted: true };
      decryptedMapRef.current[cipher] = cached;
      setDecryptedMap((prev) => ({ ...prev, [cipher]: cached }));
    }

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
    if (isTyping) {
      if (!isSelfTypingRef.current) {
        isSelfTypingRef.current = true;
        socket?.emit('typing', { to: selectedPeer._id, isTyping: true });
      }
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = setTimeout(() => {
        isSelfTypingRef.current = false;
        socket?.emit('typing', { to: selectedPeer._id, isTyping: false });
      }, 1500);
    } else {
      clearTimeout(typingTimerRef.current);
      if (isSelfTypingRef.current) {
        isSelfTypingRef.current = false;
        socket?.emit('typing', { to: selectedPeer._id, isTyping: false });
      }
    }
  };

  useEffect(() => {
    isSelfTypingRef.current = false;
    clearTimeout(typingTimerRef.current);
  }, [selectedPeerId]);

  // Emit read receipt only when conversation is visible and tab is focused
  useEffect(() => {
    if (useMock || !activeConvId || !activePeerId || !token) return undefined;
    const emitReadIfFocused = () => {
      if (canMarkConversationRead()) {
        initSocket(token)?.emit('message:read', { conversationId: activeConvId, peerId: activePeerId });
      }
    };
    window.addEventListener('focus', emitReadIfFocused);
    document.addEventListener('visibilitychange', emitReadIfFocused);
    return () => {
      window.removeEventListener('focus', emitReadIfFocused);
      document.removeEventListener('visibilitychange', emitReadIfFocused);
    };
  }, [useMock, activeConvId, activePeerId, token]);

  const handleArchiveToggle = (peer) => {
    if (!peer?._id) return;
    const nextArchived = !peer.archived;
    dispatch(setConversationArchived({ peerId: peer._id, archived: nextArchived }));

    if (useMock) {
      toast?.showUndo({
        message: nextArchived ? `Archived ${peer.name}` : `Restored ${peer.name}`,
        onUndo: () => dispatch(setConversationArchived({ peerId: peer._id, archived: !nextArchived }))
      });
      return;
    }

    toast?.showUndo({
      message: nextArchived ? `Archived ${peer.name}` : `Restored ${peer.name}`,
      onUndo: () => dispatch(setConversationArchived({ peerId: peer._id, archived: !nextArchived })),
      onCommit: () =>
        axios.put(
          `${API_URL}/api/chat/archive/${peer._id}`,
          { archived: nextArchived },
          { headers: { Authorization: `Bearer ${token}` } }
        )
    });
  };

  const handleDeleteMessage = (msg) => {
    if (!msg || !activeConvId) return;
    const msgId = msg._id || msg.tempId;
    const currentIndex = messages.findIndex((m) => (m._id || m.tempId) === msgId);
    dispatch(removeMessageById({ conversationId: activeConvId, messageId: msgId }));

    if (useMock || !msg._id || String(msg._id).startsWith('tmp-')) {
      toast?.showUndo({
        message: 'Message deleted',
        onUndo: () => dispatch(restoreMessageAt({ conversationId: activeConvId, message: msg, index: currentIndex }))
      });
      return;
    }

    toast?.showUndo({
      message: 'Message deleted',
      onUndo: () => dispatch(restoreMessageAt({ conversationId: activeConvId, message: msg, index: currentIndex })),
      onCommit: () =>
        axios.delete(`${API_URL}/api/chat/message/${msg._id}`, {
          headers: { Authorization: `Bearer ${token}` }
        })
    });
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

  const archivedCount = conversations.filter((c) => c.archived).length;
  const filteredConvs = conversations.filter((c) => {
    const matchesArchive = showArchived ? Boolean(c.archived) : !c.archived;
    const matchesSearch = (c.name || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesArchive && matchesSearch;
  });
  const visibleMessages = showMediaOnly
    ? messages.filter((m) => m.type === 'attachments' || m.attachments?.length > 0)
    : messages;
  const socketBanner = !useMock ? getSocketBannerInfo(socketState) : null;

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
          formatPreview={(lastMsg, peerId) => resolveMessageForPeer(lastMsg, peerId).text}
          useMock={useMock}
          onToggleMock={() => {
            setLoadingConvs(true);
            setShowMediaOnly(false);
            setUseMock((v) => !v);
          }}
          showArchived={showArchived}
          onToggleShowArchived={() => setShowArchived((v) => !v)}
          archivedCount={archivedCount}
        />
      }
      main={
        <main className="lr-chat-main" aria-label="Active chat">
          {socketBanner && (
            <div className={`lr-conn-banner is-${socketBanner.tone}`} role="status">
              {socketBanner.tone === 'offline' ? (
                <WifiOff size={15} aria-hidden="true" />
              ) : (
                <StairsLoader size="xs" decorative />
              )}
              <span>{socketBanner.text}</span>
              {socketBanner.canRetry && (
                <button
                  type="button"
                  className="lr-conn-retry-btn lr-tap-target"
                  onClick={() => {
                    dispatch(socketTransition({ type: 'MANUAL_RETRY' }));
                    manualRetrySocket();
                  }}
                >
                  <RotateCw size={13} aria-hidden="true" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {convError && !useMock && (
            <div className="lr-conn-banner is-offline" role="alert">
              <span>{convError}</span>
              <button
                type="button"
                className="lr-conn-retry-btn lr-tap-target"
                onClick={() => window.location.reload()}
              >
                <RotateCw size={13} aria-hidden="true" /> Retry
              </button>
            </div>
          )}

          {selectedPeer && (
            <ChatHeader
              peer={selectedPeer}
              onBack={() => dispatch(selectPeer(null))}
              onTogglePin={() => dispatch(togglePinConversation(selectedPeer._id))}
              onToggleArchive={() => handleArchiveToggle(selectedPeer)}
              mediaActive={showMediaOnly}
              onOpenMedia={() => setShowMediaOnly((v) => !v)}
              onOpenDocs={() => navigate(user?.role === 'lawyer' ? '/lawyer-dashboard' : '/user-dashboard')}
              onStartVoiceCall={() => startCall('audio')}
              onStartVideoCall={() => startCall('video')}
              chatEnv={!useMock ? chatEnvByPeer[selectedPeer._id] || null : null}
              onRotateChatKey={!useMock ? handleRotateChatKey : null}
              rotatingEnv={rotatingEnv}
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
            decryptText={(msg) => resolveMessageForPeer(msg, selectedPeer?._id).text}
            resolveMessage={(msg) => resolveMessageForPeer(msg, selectedPeer?._id)}
            isLawyer={user?.role === 'lawyer'}
            onAppointmentAction={handleAppointmentAction}
            onDelete={handleDeleteMessage}
            onRetry={(failedMsg) => {
              const tempId = failedMsg.tempId || failedMsg._id;
              dispatch(markMessageRetrying({ conversationId: activeConvId, tempId }));
              sendWithAck(initSocket(token), {
                to: selectedPeer._id,
                text: failedMsg.text || failedMsg.message,
                type: failedMsg.type,
                attachments: failedMsg.attachments,
                audioUrl: failedMsg.audioUrl,
                duration: failedMsg.duration,
                isE2EE: failedMsg.isE2EE,
                tempId
              }, activeConvId);
            }}
          />

          {selectedPeer && (
            <Composer
              onSend={handleSend}
              onSendVoice={handleSendVoice}
              onTyping={handleTyping}
              disabled={!selectedPeer}
              uploadProgress={uploadProgress}
              draftKey={selectedPeer?._id ? `lr_chat_draft_${currentUserId || 'guest'}_${selectedPeer._id}` : ''}
            />
          )}
        </main>
      }
    />
  );
};

export default ChatPage;
