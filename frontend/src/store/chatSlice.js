import { createSlice } from '@reduxjs/toolkit';

const getConvKey = (a, b) => [String(a), String(b)].sort().join('_');

const initialState = {
  connectionStatus: 'disconnected',
  conversations: [],
  selectedPeerId: null,
  messagesByConv: {},
  paginationByConv: {},
  onlineUsers: {},
  lastSeenByUser: {},
  typingByUser: {},
  pendingQueue: []
};

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setConnectionStatus: (state, action) => {
      state.connectionStatus = action.payload;
    },
    setConversations: (state, action) => {
      state.conversations = action.payload.map((conv) => ({
        ...conv,
        online: Boolean(state.onlineUsers[conv._id] ?? conv.online),
        lastSeen: state.lastSeenByUser[conv._id] || conv.lastSeen || null,
        isTyping: Boolean(state.typingByUser[conv._id] ?? conv.isTyping)
      }));
    },
    upsertConversationPeer: (state, action) => {
      const peer = action.payload;
      if (!peer?._id) return;
      const exists = state.conversations.some((c) => c._id === peer._id);
      if (!exists) {
        state.conversations.unshift({
          ...peer,
          online: Boolean(state.onlineUsers[peer._id]),
          unreadCount: peer.unreadCount || 0
        });
      }
    },
    selectPeer: (state, action) => {
      state.selectedPeerId = action.payload;
      if (action.payload) {
        state.conversations = state.conversations.map((c) =>
          c._id === action.payload ? { ...c, unreadCount: 0 } : c
        );
      }
    },
    togglePinConversation: (state, action) => {
      const peerId = action.payload;
      state.conversations = state.conversations.map((c) =>
        c._id === peerId ? { ...c, pinned: !c.pinned } : c
      );
    },
    setInitialMessages: (state, action) => {
      const { conversationId, messages, nextCursor, hasMore } = action.payload;
      state.messagesByConv[conversationId] = messages;
      state.paginationByConv[conversationId] = {
        nextCursor: nextCursor || null,
        hasMore: Boolean(hasMore),
        loading: false,
        loadingMore: false
      };
    },
    prependOlderMessages: (state, action) => {
      const { conversationId, messages, nextCursor, hasMore } = action.payload;
      const existing = state.messagesByConv[conversationId] || [];
      const seen = new Set(existing.map((m) => m._id));
      const uniqueOlder = messages.filter((m) => !seen.has(m._id));
      state.messagesByConv[conversationId] = [...uniqueOlder, ...existing];
      state.paginationByConv[conversationId] = {
        nextCursor: nextCursor || null,
        hasMore: Boolean(hasMore),
        loading: false,
        loadingMore: false
      };
    },
    setPaginationState: (state, action) => {
      const { conversationId, loading, loadingMore } = action.payload;
      const prev = state.paginationByConv[conversationId] || {};
      state.paginationByConv[conversationId] = {
        ...prev,
        ...(loading !== undefined ? { loading } : {}),
        ...(loadingMore !== undefined ? { loadingMore } : {})
      };
    },
    addOptimisticMessage: (state, action) => {
      const { conversationId, message } = action.payload;
      const list = state.messagesByConv[conversationId] || [];
      state.messagesByConv[conversationId] = [...list, message];
      state.conversations = state.conversations.map((c) =>
        c.conversationId === conversationId || c._id === message.receiver
          ? { ...c, lastMessage: message }
          : c
      );
    },
    confirmMessageSent: (state, action) => {
      const { conversationId, tempId, message } = action.payload;
      const list = state.messagesByConv[conversationId] || [];
      state.messagesByConv[conversationId] = list.map((m) =>
        m.tempId === tempId || m._id === tempId ? { ...message, sendFailed: false } : m
      );
      state.pendingQueue = state.pendingQueue.filter((item) => item.tempId !== tempId);
    },
    markMessageFailed: (state, action) => {
      const { conversationId, tempId } = action.payload;
      const list = state.messagesByConv[conversationId] || [];
      state.messagesByConv[conversationId] = list.map((m) =>
        m.tempId === tempId || m._id === tempId ? { ...m, sendFailed: true } : m
      );
    },
    enqueuePendingMessage: (state, action) => {
      const item = action.payload;
      if (!state.pendingQueue.some((q) => q.tempId === item.tempId)) {
        state.pendingQueue.push(item);
      }
    },
    removePendingMessage: (state, action) => {
      state.pendingQueue = state.pendingQueue.filter((q) => q.tempId !== action.payload);
    },
    receiveNewMessage: (state, action) => {
      const { message, currentUserId } = action.payload;
      const senderId = String(message.senderId || message.sender || '');
      const receiverId = String(message.receiver || '');
      const peerId = senderId === String(currentUserId) ? receiverId : senderId;
      const convId = message.conversationId || getConvKey(senderId, receiverId);

      const list = state.messagesByConv[convId] || [];
      if (!list.some((m) => m._id && m._id === message._id)) {
        state.messagesByConv[convId] = [...list, message];
      }

      const isActivePeer = state.selectedPeerId === peerId;
      state.conversations = state.conversations.map((c) =>
        c._id === peerId
          ? {
              ...c,
              lastMessage: message,
              unreadCount: isActivePeer || senderId === String(currentUserId)
                ? 0
                : (c.unreadCount || 0) + 1
            }
          : c
      );
    },
    handlePresenceList: (state, action) => {
      const map = {};
      (action.payload || []).forEach((id) => {
        map[String(id)] = true;
      });
      state.onlineUsers = map;
      state.conversations = state.conversations.map((c) => ({
        ...c,
        online: Boolean(map[c._id])
      }));
    },
    handlePresenceUpdate: (state, action) => {
      const { userId, online, lastSeen } = action.payload || {};
      if (!userId) return;
      state.onlineUsers[userId] = Boolean(online);
      if (lastSeen) {
        state.lastSeenByUser[userId] = lastSeen;
      }
      state.conversations = state.conversations.map((c) =>
        c._id === userId
          ? { ...c, online: Boolean(online), lastSeen: lastSeen || c.lastSeen }
          : c
      );
    },
    handleTypingUpdate: (state, action) => {
      const { from, isTyping } = action.payload || {};
      if (!from) return;
      state.typingByUser[from] = Boolean(isTyping);
      state.conversations = state.conversations.map((c) =>
        c._id === from ? { ...c, isTyping: Boolean(isTyping) } : c
      );
    },
    handleMessageDelivered: (state, action) => {
      const { messageId, conversationId } = action.payload || {};
      const list = state.messagesByConv[conversationId];
      if (!list) return;
      state.messagesByConv[conversationId] = list.map((m) =>
        m._id === messageId && m.status === 'sent' ? { ...m, status: 'delivered' } : m
      );
    },
    handleMessagesRead: (state, action) => {
      const { conversationId, readerId } = action.payload || {};
      if (conversationId && state.messagesByConv[conversationId]) {
        state.messagesByConv[conversationId] = state.messagesByConv[conversationId].map((m) =>
          String(m.receiver) === String(readerId) ? { ...m, status: 'read' } : m
        );
      }
      state.conversations = state.conversations.map((c) =>
        c._id === readerId && c.lastMessage
          ? { ...c, lastMessage: { ...c.lastMessage, status: 'read' } }
          : c
      );
    },
    updateAppointmentStatusInChat: (state, action) => {
      const { conversationId, appointmentId, status } = action.payload;
      const list = state.messagesByConv[conversationId];
      if (!list) return;
      state.messagesByConv[conversationId] = list.map((m) =>
        m.appointmentData?.appointmentId === appointmentId
          ? { ...m, appointmentData: { ...m.appointmentData, status } }
          : m
      );
    },
    resetChatState: () => initialState
  }
});

export const {
  setConnectionStatus,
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
  receiveNewMessage,
  handlePresenceList,
  handlePresenceUpdate,
  handleTypingUpdate,
  handleMessageDelivered,
  handleMessagesRead,
  updateAppointmentStatusInChat,
  resetChatState
} = chatSlice.actions;

export default chatSlice.reducer;
