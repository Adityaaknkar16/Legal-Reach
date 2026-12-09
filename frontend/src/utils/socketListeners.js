import {
  setConnectionStatus,
  socketTransition,
  handlePresenceList,
  handlePresenceUpdate,
  handleTypingUpdate,
  receiveNewMessage,
  handleMessageDelivered,
  handleMessagesRead
} from '../store/chatSlice';

export const canMarkConversationRead = () =>
  typeof document !== 'undefined' && !document.hidden && document.hasFocus();

/**
 * Binds real-time Socket.io events to the Redux chat store.
 * Enforces Socket and Read-Receipt rules cleanly.
 */
export const bindChatSocketListeners = ({
  socket,
  dispatch,
  currentUserId,
  getSelectedPeerId,
  onReconnectFlush
}) => {
  if (!socket) return () => {};

  if (socket.connected) {
    dispatch(socketTransition({ type: 'CONNECT_SUCCESS' }));
  } else {
    dispatch(setConnectionStatus('connecting'));
  }

  const onConnect = () => {
    dispatch(socketTransition({ type: 'CONNECT_SUCCESS' }));
    onReconnectFlush?.();
  };
  const onDisconnect = () => {
    dispatch(socketTransition({ type: 'DISCONNECT' }));
  };
  const onReconnectAttempt = () => {
    dispatch(socketTransition({ type: 'RECONNECT_ATTEMPT' }));
  };
  const onConnectError = () => {
    dispatch(socketTransition({ type: 'CONNECT_ERROR' }));
  };
  const onReconnectFailed = () => {
    dispatch(socketTransition({ type: 'RETRIES_EXHAUSTED' }));
  };
  const onPresenceList = (ids) => dispatch(handlePresenceList(ids));
  const onPresence = (data) => dispatch(handlePresenceUpdate(data));
  const onTyping = (data) => dispatch(handleTypingUpdate(data));
  const onMessageDelivered = (data) => dispatch(handleMessageDelivered(data));
  const onMessageRead = (data) => dispatch(handleMessagesRead(data));

  const onMessageNew = (message) => {
    dispatch(receiveNewMessage({ message, currentUserId }));
    const senderId = String(message.senderId || message.sender || '');
    const activePeerId = getSelectedPeerId?.();
    if (activePeerId && senderId === String(activePeerId) && canMarkConversationRead()) {
      socket.emit('message:read', {
        conversationId: message.conversationId,
        peerId: senderId
      });
    } else if (message._id && senderId !== String(currentUserId)) {
      socket.emit('message:delivered', { messageId: message._id });
    }
  };

  socket.on('connect', onConnect);
  socket.on('disconnect', onDisconnect);
  socket.on('connect_error', onConnectError);
  socket.io?.on('reconnect_attempt', onReconnectAttempt);
  socket.io?.on('reconnect_failed', onReconnectFailed);
  socket.on('presence:list', onPresenceList);
  socket.on('presence', onPresence);
  socket.on('typing', onTyping);
  socket.on('message:new', onMessageNew);
  socket.on('message:delivered', onMessageDelivered);
  socket.on('message:read', onMessageRead);

  return () => {
    socket.off('connect', onConnect);
    socket.off('disconnect', onDisconnect);
    socket.off('connect_error', onConnectError);
    socket.io?.off('reconnect_attempt', onReconnectAttempt);
    socket.io?.off('reconnect_failed', onReconnectFailed);
    socket.off('presence:list', onPresenceList);
    socket.off('presence', onPresence);
    socket.off('typing', onTyping);
    socket.off('message:new', onMessageNew);
    socket.off('message:delivered', onMessageDelivered);
    socket.off('message:read', onMessageRead);
  };
};
