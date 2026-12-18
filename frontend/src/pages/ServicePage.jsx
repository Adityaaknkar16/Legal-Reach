import React, { useState, useEffect, useRef, useMemo } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  Phone,
  Video,
  Paperclip,
  Image as ImageIcon,
  Send,
  Clock,
  FileText,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Search,
  MessageSquare,
  ShieldCheck,
  MapPin,
  Lock,
  X,
  UserPlus,
  Inbox,
  Check,
  Users,
  Briefcase
} from 'lucide-react';
import { API_URL } from '../config/env';
import { initSocket } from '../utils/socket';
import {
  decryptChatPayload,
  decryptFileFromE2EE,
  decryptMessage,
  encryptChatPayload,
  encryptFileForE2EE,
  ensureE2eeIdentity,
  generateRoomKey,
  parseDecryptedChatEnvelope
} from '../utils/cryptoUtils';
import { useCall } from '../context/useCall';
import { ServiceSkeleton, ChatHistorySkeleton } from '../components/Skeleton';
import './ServicePage.css';

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const emitServiceMessageWithAck = (
  socket,
  payload,
  { onSuccess, onFailure, timeoutMs = 15000 }
) => {
  let settled = false;
  const ackTimer = window.setTimeout(() => {
    if (settled) return;
    settled = true;
    onFailure('Message delivery timed out. Please check your connection and retry.');
  }, timeoutMs);

  socket.emit('message:send', payload, (ack) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(ackTimer);
    if (ack?.ok && ack.message) {
      onSuccess(ack.message);
    } else {
      onFailure(ack?.error || 'Message delivery failed.');
    }
  });
};

const ServicePage = () => {
  const [lawyers, setLawyers] = useState([]);
  const [activeChats, setActiveChats] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatMessage, setChatMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [loadingChat, setLoadingChat] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [decryptedMap, setDecryptedMap] = useState({});
  const [decryptedMediaUrls, setDecryptedMediaUrls] = useState({});
  const decryptedMapRef = useRef({});
  const navigate = useNavigate();
  const { startCall: startWebRtcCall } = useCall();

  const user = useMemo(() => getStoredUser(), []);
  const currentUserId = user?._id || '';
  const userRole = user?.role || '';
  const isLawyer = userRole === 'lawyer';

  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);
  const photoInputRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token || !currentUserId) {
      navigate('/login');
      return;
    }

    const fetchData = async () => {
      try {
        const authConfig = { headers: { Authorization: `Bearer ${token}` } };
        const [lawyerRes, chatRes, pendingRes] = await Promise.all([
          axios.get(`${API_URL}/api/auth/lawyers`),
          axios.get(`${API_URL}/api/connect/my-connections`, authConfig),
          userRole === 'lawyer'
            ? axios.get(`${API_URL}/api/connect/pending`, authConfig).catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] })
        ]);
        setLawyers(Array.isArray(lawyerRes.data) ? lawyerRes.data : []);
        setActiveChats(Array.isArray(chatRes.data) ? chatRes.data : []);
        setPendingRequests(Array.isArray(pendingRes.data) ? pendingRes.data : []);
      } catch (error) {
        console.error('Error fetching data:', error);
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          navigate('/login');
          return;
        }
        setStatusMessage({
          type: 'error',
          text: error.response?.data?.message || 'Unable to load consultation workspace. Please refresh to retry.'
        });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [navigate, currentUserId, userRole]);

  const activeChatId = selectedChat?._id || '';

  useEffect(() => {
    if (activeChatId && currentUserId) {
      const token = localStorage.getItem('token');
      const socket = initSocket(token);

      fetch(`${API_URL}/api/chat/history/${activeChatId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
        .then(async (res) => {
          if (!res.ok) throw new Error('Unable to load chat history');
          return res.json();
        })
        .then((data) => setChatMessages(Array.isArray(data) ? data : []))
        .catch(() => {
          setChatMessages([]);
        })
        .finally(() => setLoadingChat(false));

      const handleReceiveMessage = (data) => {
        const sId = String(data.senderId || data.sender?._id || data.sender || '');
        const rId = String(data.receiver?._id || data.receiver || '');
        if (sId === activeChatId || (sId === currentUserId && rId === activeChatId)) {
          setChatMessages((prev) => {
            if (data._id && prev.some((m) => String(m._id) === String(data._id))) {
              return prev;
            }
            return [...prev, data];
          });
        }
      };

      socket?.on('message:new', handleReceiveMessage);
      return () => {
        socket?.off('message:new', handleReceiveMessage);
      };
    }
    return undefined;
  }, [activeChatId, currentUserId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token && currentUserId) {
      initSocket(token);
      ensureE2eeIdentity(currentUserId, token).catch(() => {});
    }
  }, [currentUserId]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!currentUserId || !selectedChat?._id || !token || chatMessages.length === 0) return undefined;

    const pending = [];
    const seen = new Set();
    chatMessages.forEach((msg) => {
      if (msg?.type === 'call') return;
      const raw = msg?.message || '';
      if (typeof raw === 'string' && raw.startsWith('E2EE:v2:') && !decryptedMapRef.current[raw] && !seen.has(raw)) {
        seen.add(raw);
        pending.push(raw);
      }
    });

    if (pending.length === 0) return undefined;
    let cancelled = false;
    Promise.all(
      pending.map(async (raw) => {
        const dec = await decryptChatPayload(raw, currentUserId, selectedChat._id, selectedChat, token);
        return { raw, dec };
      })
    ).then((results) => {
      if (cancelled) return;
      const batch = {};
      results.forEach(({ raw, dec }) => {
        if (dec) {
          batch[raw] = dec;
          decryptedMapRef.current[raw] = dec;
        }
      });
      if (Object.keys(batch).length > 0) {
        setDecryptedMap((prev) => ({ ...prev, ...batch }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [chatMessages, currentUserId, selectedChat]);

  const resolveServiceMessage = (msg) => {
    const raw = msg?.message || '';
    if (!raw || msg?.type === 'call' || (msg?.isE2EE === false && msg?.isEncrypted === false)) {
      return { text: raw, file: null };
    }
    let parsed;
    if (typeof raw === 'string' && raw.startsWith('E2EE:v2:')) {
      parsed = decryptedMap[raw] || decryptedMapRef.current[raw] || { text: 'Decrypting message...', files: null };
    } else if (typeof raw === 'string' && raw.startsWith('E2EE:v1:')) {
      parsed = parseDecryptedChatEnvelope(decryptMessage(raw, generateRoomKey(user?._id, selectedChat?._id)));
    } else {
      parsed = parseDecryptedChatEnvelope(raw);
    }
    return {
      text: parsed.text || '',
      file: parsed.files?.[0] || null
    };
  };

  useEffect(() => {
    const encryptedFiles = [];
    chatMessages.forEach((msg) => {
      const raw = msg?.message || '';
      const cached = decryptedMap[raw] || decryptedMapRef.current[raw];
      const f = cached?.files?.[0];
      if (f?.url && f?.key && !decryptedMediaUrls[f.url]) {
        encryptedFiles.push(f);
      }
    });
    if (encryptedFiles.length === 0) return undefined;

    let cancelled = false;
    Promise.all(
      encryptedFiles.map(async (f) => {
        try {
          const resolved = await decryptFileFromE2EE(f.url, f.key, f.mimeType || 'application/octet-stream');
          return [f.url, resolved];
        } catch {
          return [f.url, null];
        }
      })
    ).then((pairs) => {
      if (cancelled) return;
      const updates = {};
      pairs.forEach(([url, val]) => {
        if (val) updates[url] = val;
      });
      if (Object.keys(updates).length > 0) {
        setDecryptedMediaUrls((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [chatMessages, decryptedMap, decryptedMediaUrls]);

  const sendMessage = async () => {
    if (chatMessage.trim() === '' || !selectedChat) return;

    const plainText = chatMessage.trim();
    const token = localStorage.getItem('token');
    const socket = initSocket(token);
    if (!socket?.connected) {
      setStatusMessage({
        type: 'error',
        text: 'Chat connection is reconnecting. Please wait a moment and try again.'
      });
      return;
    }

    const { cipher } = await encryptChatPayload(user._id, selectedChat._id, plainText, selectedChat, token);
    const cached = { text: plainText, files: null, audio: null, decrypted: true };
    decryptedMapRef.current[cipher] = cached;
    setDecryptedMap((prev) => ({ ...prev, [cipher]: cached }));

    const tempId = `sp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const messageData = {
      tempId,
      sender: user._id,
      receiver: selectedChat._id,
      message: cipher,
      isE2EE: true,
      createdAt: new Date()
    };

    setChatMessages((prev) => [...prev, messageData]);
    setChatMessage('');

    emitServiceMessageWithAck(
      socket,
      {
        tempId,
        to: selectedChat._id,
        text: cipher,
        type: 'text',
        isE2EE: true
      },
      {
        onSuccess: (confirmed) => {
          setChatMessages((prev) => prev.map((m) => (m.tempId === tempId ? confirmed : m)));
        },
        onFailure: (errorText) => {
          setChatMessages((prev) => prev.filter((m) => m.tempId !== tempId));
          setChatMessage((cur) => cur || plainText);
          setStatusMessage({ type: 'error', text: errorText });
        }
      }
    );
  };

  const uploadAndSend = async (file) => {
    if (!file || !selectedChat) return;
    if (file.size > 10 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: `"${file.name}" exceeds the 10 MB upload limit.` });
      return;
    }
    try {
      setUploading(true);
      setUploadPercent(0);
      const token = localStorage.getItem('token');
      const enc = await encryptFileForE2EE(file);
      const formData = new FormData();
      formData.append('file', enc?.encryptedFile || file);

      const res = await axios.post(`${API_URL}/api/chat/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadPercent(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        }
      });

      const { fileUrl, fileName, fileType } = res.data;
      const realMime = enc ? enc.origMimeType : fileType;
      const realName = enc ? enc.origName : fileName;
      const isImg = realMime?.startsWith('image/');
      const plainLabel = isImg ? 'Shared an image' : `Shared document: ${realName}`;

      const secretFile = enc
        ? { url: fileUrl, key: enc.keyB64, name: realName, mimeType: realMime, size: enc.origSize }
        : null;
      const payloadToEncrypt = secretFile
        ? { __lre2ee: 2, text: plainLabel, files: [secretFile] }
        : plainLabel;

      const { cipher } = await encryptChatPayload(user._id, selectedChat._id, payloadToEncrypt, selectedChat, token);
      const cached = { text: plainLabel, files: secretFile ? [secretFile] : null, audio: null, decrypted: true };
      decryptedMapRef.current[cipher] = cached;
      setDecryptedMap((prev) => ({ ...prev, [cipher]: cached }));

      const publicName = enc ? 'Encrypted attachment' : fileName;
      const publicMime = enc ? 'application/octet-stream' : fileType;

      const tempId = `sp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const messageData = {
        tempId,
        sender: user._id,
        receiver: selectedChat._id,
        message: cipher,
        isE2EE: true,
        fileUrl,
        fileName: publicName,
        fileType: publicMime,
        createdAt: new Date()
      };

      const socket = initSocket(token);
      if (!socket?.connected) {
        setStatusMessage({
          type: 'error',
          text: 'File uploaded, but chat socket is disconnected. Please retry sending.'
        });
        return;
      }

      setChatMessages((prev) => [...prev, messageData]);
      emitServiceMessageWithAck(
        socket,
        {
          tempId,
          to: selectedChat._id,
          text: cipher,
          type: 'attachments',
          attachments: [{ url: fileUrl, name: publicName, mimeType: publicMime }],
          isE2EE: true
        },
        {
          onSuccess: (confirmed) => {
            setChatMessages((prev) => prev.map((m) => (m.tempId === tempId ? confirmed : m)));
          },
          onFailure: (errorText) => {
            setChatMessages((prev) => prev.filter((m) => m.tempId !== tempId));
            setStatusMessage({ type: 'error', text: errorText || 'Attachment delivery failed.' });
          }
        }
      );
    } catch (err) {
      console.error('Upload error:', err);
      setStatusMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to upload file'
      });
    } finally {
      setUploading(false);
      setUploadPercent(0);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      uploadAndSend(file);
      e.target.value = '';
    }
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      uploadAndSend(file);
      e.target.value = '';
    }
  };

  const startAudioCall = () => {
    if (!selectedChat) return;
    startWebRtcCall({
      to: selectedChat._id,
      peerName: selectedChat.name,
      callType: 'audio'
    });
  };

  const startVideoCall = () => {
    if (!selectedChat) return;
    startWebRtcCall({
      to: selectedChat._id,
      peerName: selectedChat.name,
      callType: 'video'
    });
  };

  const sendRequest = async (lawyerId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setStatusMessage({ type: 'error', text: 'Please log in to send connection requests.' });
        setTimeout(() => navigate('/login'), 1500);
        return;
      }

      await axios.post(
        `${API_URL}/api/connect/send`,
        { lawyerId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStatusMessage({
        type: 'success',
        text: 'Connection request sent successfully! You will be notified once accepted.'
      });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    } catch (error) {
      setStatusMessage({
        type: 'error',
        text: 'Request failed: ' + (error.response?.data?.message || error.message)
      });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    }
  };

  const handleAcceptRequest = async (reqId) => {
    try {
      const token = localStorage.getItem('token');
      const authConfig = { headers: { Authorization: `Bearer ${token}` } };
      await axios.put(`${API_URL}/api/connect/accept/${reqId}`, {}, authConfig);
      setPendingRequests((prev) => prev.filter((req) => req._id !== reqId));
      const chatRes = await axios.get(`${API_URL}/api/connect/my-connections`, authConfig);
      setActiveChats(Array.isArray(chatRes.data) ? chatRes.data : []);
      setStatusMessage({
        type: 'success',
        text: 'Client request accepted! You can now open chat or start a call.'
      });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    } catch (error) {
      setStatusMessage({
        type: 'error',
        text: 'Could not accept request: ' + (error.response?.data?.message || error.message)
      });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    }
  };

  const handleDeclineRequest = async (reqId) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API_URL}/api/connect/reject/${reqId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setPendingRequests((prev) => prev.filter((req) => req._id !== reqId));
      setStatusMessage({ type: 'success', text: 'Client connection request declined.' });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 3500);
    } catch (error) {
      setStatusMessage({
        type: 'error',
        text: 'Could not decline request: ' + (error.response?.data?.message || error.message)
      });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    }
  };

  const filteredActiveChats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeChats;
    return activeChats.filter((c) =>
      [c.name, c.email, c.city].filter(Boolean).some((val) => String(val).toLowerCase().includes(q))
    );
  }, [activeChats, searchQuery]);

  const filteredPendingRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pendingRequests;
    return pendingRequests.filter((req) =>
      [req.sender?.name, req.sender?.email]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [pendingRequests, searchQuery]);

  const filteredLawyers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const peers = lawyers.filter((l) => String(l._id) !== String(user?._id || ''));
    if (!q) return peers;
    return peers.filter((l) =>
      [l.name, l.specialization, l.city]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [lawyers, searchQuery, user?._id]);

  if (loading) {
    return (
      <div className="lr-service-page">
        <div className="lr-service-layout">
          <div className="lr-service-main">
            <ServiceSkeleton />
          </div>
        </div>
      </div>
    );
  }

  return (
    <main className="lr-service-page">
      <div className="lr-service-layout">
        <div className="lr-service-main">
          <header className="lr-service-hero">
            <div>
              <span className="lr-service-pill">
                {isLawyer ? <Briefcase size={12} /> : <Lock size={12} />}
                {isLawyer ? 'Advocate Practice Desk' : 'Encrypted Consultation Services'}
              </span>
              <h1>{isLawyer ? 'Client Desk & Live Consultations' : 'Legal Services & Live Chat'}</h1>
              <p>
                {isLawyer
                  ? 'Review incoming client connection requests, chat securely, and start live WebRTC audio or video consultations.'
                  : 'Connect with verified advocates, manage active consultations, and start WebRTC calls directly from your workspace.'}
              </p>
            </div>

            <div className="lr-service-search-wrap">
              <Search size={16} className="lr-service-search-icon" aria-hidden="true" />
              <input
                type="search"
                placeholder={
                  isLawyer ? 'Search clients, requests, or peers...' : 'Search advocate or city...'
                }
                aria-label={isLawyer ? 'Search clients and advocates' : 'Search advocates'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="lr-service-search-input"
              />
            </div>
          </header>

          {statusMessage.text && (
            <div
              role="status"
              className={`lr-service-alert ${
                statusMessage.type === 'success' ? 'is-success' : 'is-error'
              }`}
            >
              {statusMessage.type === 'success' ? (
                <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              ) : (
                <AlertCircle size={18} style={{ flexShrink: 0 }} />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {isLawyer && (
            <section className="lr-service-section" aria-labelledby="pending-requests-heading">
              <h2 id="pending-requests-heading" className="lr-service-section-title">
                <Inbox size={19} color="#166534" /> Incoming Client Requests (
                {filteredPendingRequests.length})
              </h2>

              {filteredPendingRequests.length === 0 ? (
                <div className="lr-service-card" style={{ textAlign: 'center', padding: '28px' }}>
                  <p style={{ margin: 0, color: '#55605a' }}>
                    {searchQuery.trim()
                      ? 'No pending client requests match your search.'
                      : 'All caught up — no pending client connection requests right now.'}
                  </p>
                </div>
              ) : (
                <div className="lr-service-grid">
                  {filteredPendingRequests.map((req) => {
                    const senderName = req.sender?.name || 'New Client';
                    const initial = senderName.trim().charAt(0).toUpperCase();
                    return (
                      <article key={req._id} className="lr-service-card">
                        <div className="lr-service-card-head">
                          <div className="lr-service-avatar">{initial}</div>
                          <div style={{ minWidth: 0 }}>
                            <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 600 }}>
                              {senderName}
                            </h3>
                            <span className="lr-service-pending-badge">Pending Request</span>
                          </div>
                        </div>
                        {req.sender?.email && (
                          <div style={{ fontSize: '13px', color: '#55605a' }}>
                            {req.sender.email}
                          </div>
                        )}
                        <div className="lr-service-card-actions">
                          <button
                            type="button"
                            className="lr-service-btn-accept"
                            onClick={() => handleAcceptRequest(req._id)}
                          >
                            <Check size={14} /> Accept
                          </button>
                          <button
                            type="button"
                            className="lr-service-btn-decline"
                            onClick={() => handleDeclineRequest(req._id)}
                          >
                            <X size={14} /> Decline
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {(filteredActiveChats.length > 0 || isLawyer) && (
            <section className="lr-service-section" aria-labelledby="active-chats-heading">
              <h2 id="active-chats-heading" className="lr-service-section-title">
                {isLawyer ? (
                  <Users size={19} color="#166534" />
                ) : (
                  <MessageSquare size={19} color="#166534" />
                )}{' '}
                {isLawyer
                  ? `Active Client Consultations (${filteredActiveChats.length})`
                  : `Active Consultations (${filteredActiveChats.length})`}
              </h2>

              {filteredActiveChats.length === 0 ? (
                <div className="lr-service-card" style={{ textAlign: 'center', padding: '28px' }}>
                  <p style={{ margin: 0, color: '#55605a' }}>
                    {activeChats.length === 0
                      ? 'Accepted clients will appear here for live messaging and encrypted calls.'
                      : 'No connected clients match your search.'}
                  </p>
                </div>
              ) : (
                <div className="lr-service-grid">
                  {filteredActiveChats.map((chatUser) => {
                    const initial = (chatUser.name || 'U').trim().charAt(0).toUpperCase();
                    return (
                      <article key={chatUser._id} className="lr-service-card is-connected">
                        <div className="lr-service-card-head">
                          <div className="lr-service-avatar">
                            {chatUser.profilePic ? (
                              <img src={chatUser.profilePic} alt={chatUser.name} />
                            ) : (
                              initial
                            )}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <h3 style={{ margin: '0 0 3px', fontSize: '16px', fontWeight: 600 }}>
                              {chatUser.name}
                            </h3>
                            <span className="lr-service-spec-chip">
                              {isLawyer ? 'Connected Client' : 'Connected'}
                            </span>
                          </div>
                        </div>

                        {chatUser.email && isLawyer && (
                          <div style={{ fontSize: '13px', color: '#55605a' }}>{chatUser.email}</div>
                        )}

                        <div className="lr-service-card-actions">
                          <button
                            type="button"
                            className="lr-service-btn-chat"
                            onClick={() => {
                              setLoadingChat(true);
                              setSelectedChat(chatUser);
                            }}
                          >
                            <MessageSquare size={15} /> Live Chat
                          </button>
                          <button
                            type="button"
                            className="lr-service-btn-soft"
                            onClick={() =>
                              startWebRtcCall({
                                to: chatUser._id,
                                peerName: chatUser.name,
                                callType: 'video'
                              })
                            }
                            aria-label={`Video call ${chatUser.name}`}
                            title="Video Call"
                          >
                            <Video size={15} />
                          </button>
                          <button
                            type="button"
                            className="lr-service-btn-soft"
                            onClick={() =>
                              startWebRtcCall({
                                to: chatUser._id,
                                peerName: chatUser.name,
                                callType: 'audio'
                              })
                            }
                            aria-label={`Voice call ${chatUser.name}`}
                            title="Voice Call"
                          >
                            <Phone size={15} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          <section className="lr-service-section" aria-labelledby="avail-lawyers-heading">
            <h2 id="avail-lawyers-heading" className="lr-service-section-title">
              <ShieldCheck size={19} color="#166534" />{' '}
              {isLawyer
                ? `Peer Advocates Directory (${filteredLawyers.length})`
                : `Verified Advocates (${filteredLawyers.length})`}
            </h2>

            {filteredLawyers.length === 0 ? (
              <div className="lr-service-card" style={{ textAlign: 'center', padding: '36px' }}>
                <p style={{ margin: 0, color: '#55605a' }}>
                  No matching lawyers found. Try adjusting your search keyword.
                </p>
              </div>
            ) : (
              <div className="lr-service-grid">
                {filteredLawyers.map((lawyer) => {
                  const avatarSrc = lawyer.profilePic || lawyer.profileImage || '';
                  const initial = (lawyer.name || 'L').trim().charAt(0).toUpperCase();
                  return (
                    <article key={lawyer._id} className="lr-service-card">
                      <div className="lr-service-card-head">
                        <div className="lr-service-avatar">
                          {avatarSrc ? <img src={avatarSrc} alt={lawyer.name} /> : initial}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 600 }}>
                            {lawyer.name}
                          </h3>
                          <span className="lr-service-spec-chip">
                            {lawyer.specialization || 'General Practice'}
                          </span>
                        </div>
                      </div>

                      {lawyer.city && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            fontSize: '13px',
                            color: '#55605a'
                          }}
                        >
                          <MapPin size={14} /> {lawyer.city}
                        </div>
                      )}

                      <button
                        type="button"
                        className="lr-service-btn-primary"
                        onClick={() => sendRequest(lawyer._id)}
                      >
                        <UserPlus size={15} /> Connect
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {selectedChat && (
          <aside className="lr-service-chat-panel" aria-label="Quick consultation chat">
            <div className="lr-service-chat-header">
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '15px' }}>{selectedChat.name}</div>
                <div style={{ fontSize: '11.5px', color: '#4ade80', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <Lock size={11} /> End-to-End Encrypted
                </div>
              </div>

              <div className="lr-service-chat-actions">
                <button
                  type="button"
                  className="lr-service-icon-btn"
                  onClick={startAudioCall}
                  title="Voice Call"
                  aria-label="Start voice call"
                >
                  <Phone size={15} />
                </button>
                <button
                  type="button"
                  className="lr-service-icon-btn"
                  onClick={startVideoCall}
                  title="Video Call"
                  aria-label="Start video call"
                >
                  <Video size={15} />
                </button>
                <button
                  type="button"
                  className="lr-service-icon-btn"
                  onClick={() => setSelectedChat(null)}
                  title="Close chat"
                  aria-label="Close chat panel"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            <div className="lr-service-messages">
              {loadingChat ? (
                <ChatHistorySkeleton count={4} />
              ) : (
                chatMessages.map((msg, index) => {
                  const isMine =
                    String(msg.sender?._id || msg.sender || msg.senderId || '') === String(currentUserId);
                  const resolved = resolveServiceMessage(msg);
                  const encFile = resolved.file;
                  const attachUrl = encFile?.url || msg.fileUrl || msg.attachments?.[0]?.url;
                  const attachName = encFile?.name || msg.fileName || msg.attachments?.[0]?.name || 'Document';
                  const attachMime = encFile?.mimeType || msg.fileType || msg.attachments?.[0]?.mimeType || '';
                  const attachDisplayUrl = (encFile?.url && decryptedMediaUrls[encFile.url]) || (encFile?.key ? '' : attachUrl);

                  return (
                    <div
                      key={msg._id || index}
                      className={`lr-service-msg-row ${isMine ? 'is-mine' : 'is-other'}`}
                    >
                      <div className="lr-service-bubble">
                        {attachUrl && (
                          <div style={{ marginBottom: '6px' }}>
                            {attachMime.startsWith('image/') && attachDisplayUrl ? (
                              <a href={attachDisplayUrl} target="_blank" rel="noopener noreferrer">
                                <img
                                  src={attachDisplayUrl}
                                  alt={attachName}
                                  style={{
                                    maxWidth: '190px',
                                    maxHeight: '160px',
                                    borderRadius: '10px',
                                    display: 'block',
                                    objectFit: 'cover'
                                  }}
                                />
                              </a>
                            ) : attachMime.startsWith('image/') ? (
                              <span style={{ fontSize: '12px', opacity: 0.85 }}>Decrypting image...</span>
                            ) : (
                              <a
                                href={attachDisplayUrl || '#'}
                                onClick={async (e) => {
                                  if (!attachDisplayUrl && encFile?.key) {
                                    e.preventDefault();
                                    try {
                                      const blobUrl = await decryptFileFromE2EE(encFile.url, encFile.key, attachMime || 'application/octet-stream');
                                      setDecryptedMediaUrls((prev) => ({ ...prev, [encFile.url]: blobUrl }));
                                      window.open(blobUrl, '_blank', 'noopener,noreferrer');
                                    } catch {
                                      // fallback
                                    }
                                  }
                                }}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  background: isMine ? '#f4f8f5' : 'rgba(255,255,255,0.12)',
                                  color: isMine ? '#0b0f0e' : '#ffffff',
                                  padding: '6px 10px',
                                  borderRadius: '10px',
                                  textDecoration: 'none',
                                  fontWeight: 600,
                                  fontSize: '12px'
                                }}
                              >
                                <FileText size={13} /> {attachName}{' '}
                                <ExternalLink size={11} />
                              </a>
                            )}
                          </div>
                        )}
                        <div>{resolved.text}</div>
                        <span className="lr-service-msg-time">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}

              {uploading && (
                <div className="lr-service-msg-row is-mine">
                  <div className="lr-service-bubble" style={{ fontSize: '12.5px', opacity: 0.85 }}>
                    <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '5px' }} />
                    Uploading document... {uploadPercent}%
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="lr-service-composer">
              <button
                type="button"
                className="lr-service-composer-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Attach document (max 10 MB)"
                aria-label="Attach document"
              >
                <Paperclip size={15} />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />

              <button
                type="button"
                className="lr-service-composer-btn"
                onClick={() => photoInputRef.current?.click()}
                title="Attach photo (max 10 MB)"
                aria-label="Attach photo"
              >
                <ImageIcon size={15} />
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handlePhotoUpload}
              />

              <input
                type="text"
                placeholder="Write a message..."
                value={chatMessage}
                onChange={(e) => setChatMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                className="lr-service-composer-input"
              />

              <button
                type="button"
                onClick={sendMessage}
                className="lr-service-composer-btn is-send"
                aria-label="Send message"
              >
                <Send size={14} />
              </button>
            </div>
          </aside>
        )}
      </div>
    </main>
  );
};

export default ServicePage;
