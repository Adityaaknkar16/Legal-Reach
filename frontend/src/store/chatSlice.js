import { createSlice } from '@reduxjs/toolkit';
import {
  createInitialSocketState,
  socketReducer,
  MESSAGE_STATES,
  transitionMessageStatus
} from '../state';

const getConvKey = (a, b) => [String(a), String(b)].sort().join('_');

const initialState = {
  connectionStatus: 'connecting',
  socketState: createInitialSocketState(),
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
    socketTransition: (state, action) => {
      const next = socketReducer(state.socketState, action.payload);
      state.socketState = next;
      state.connectionStatus = next.status;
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
    setConversationArchived: (state, action) => {
      const { peerId, archived } = action.payload;
      state.conversations = state.conversations.map((c) =>
        c._id === peerId ? { ...c, archived: Boolean(archived) } : c
      );
      if (archived && state.selectedPeerId === peerId) {
        state.selectedPeerId = null;
      }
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
      const sendingMessage = {
        ...message,
        status: MESSAGE_STATES.SENDING,
        sendFailed: false
      };
      const list = state.messagesByConv[conversationId] || [];
      state.messagesByConv[conversationId] = [...list, sendingMessage];
      state.conversations = state.conversations.map((c) =>
        c.conversationId === conversationId || c._id === sendingMessage.receiver
          ? { ...c, lastMessage: sendingMessage }
          : c
      );
    },
    markMessageRetrying: (state, action) => {
      const { conversationId, tempId } = action.payload;
      const list = state.messagesByConv[conversationId] || [];
      state.messagesByConv[conversationId] = list.map((m) =>
        m.tempId === tempId || m._id === tempId
          ? {
              ...m,
              status: transitionMessageStatus(m.status, 'RETRY'),
              sendFailed: false
            }
          : m
      );
    },
    confirmMessageSent: (state, action) => {
      const { conversationId, tempId, message } = action.payload;
      const list = state.messagesByConv[conversationId] || [];
      state.messagesByConv[conversationId] = list.map((m) => {
        if (m.tempId !== tempId && m._id !== tempId) return m;
        const targetStatus =
          message.status === MESSAGE_STATES.DELIVERED
            ? transitionMessageStatus(m.status, 'MARK_DELIVERED')
            : message.status === MESSAGE_STATES.READ
              ? transitionMessageStatus(m.status, 'MARK_READ')
              : transitionMessageStatus(m.status, 'ACK_SENT');
        return { ...message, status: targetStatus, sendFailed: false };
      });
      state.pendingQueue = state.pendingQueue.filter((item) => item.tempId !== tempId);
    },
    markMessageFailed: (state, action) => {
      const { conversationId, tempId } = action.payload;
      const list = state.messagesByConv[conversationId] || [];
      state.messagesByConv[conversationId] = list.map((m) =>
        m.tempId === tempId || m._id === tempId
          ? {
              ...m,
              status: transitionMessageStatus(m.status, 'ACK_FAILED'),
              sendFailed: true
            }
          : m
      );
    },
    removeMessageById: (state, action) => {
      const { conversationId, messageId } = action.payload;
      const list = state.messagesByConv[conversationId] || [];
      state.messagesByConv[conversationId] = list.filter(
        (m) => m._id !== messageId && m.tempId !== messageId
      );
    },
    restoreMessageAt: (state, action) => {
      const { conversationId, message, index } = action.payload;
      const list = state.messagesByConv[conversationId] || [];
      if (list.some((m) => m._id && m._id === message._id)) return;
      const next = [...list];
      const safeIndex = Math.max(0, Math.min(next.length, index ?? next.length));
      next.splice(safeIndex, 0, message);
      state.messagesByConv[conversationId] = next;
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
              archived: false,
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
        m._id === messageId
          ? { ...m, status: transitionMessageStatus(m.status, 'MARK_DELIVERED') }
          : m
      );
    },
    handleMessagesRead: (state, action) => {
      const { conversationId, readerId } = action.payload || {};
      if (conversationId && state.messagesByConv[conversationId]) {
        state.messagesByConv[conversationId] = state.messagesByConv[conversationId].map((m) =>
          String(m.receiver) === String(readerId)
            ? { ...m, status: transitionMessageStatus(m.status, 'MARK_READ') }
            : m
        );
      }
      state.conversations = state.conversations.map((c) =>
        c._id === readerId && c.lastMessage
          ? {
              ...c,
              lastMessage: {
                ...c.lastMessage,
                status: transitionMessageStatus(c.lastMessage.status, 'MARK_READ')
              }
            }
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
