export const SOCKET_STATES = {
  CONNECTING: 'connecting',
  ONLINE: 'online',
  RECONNECTING: 'reconnecting',
  OFFLINE: 'offline'
};

export const MAX_SOCKET_RETRIES = 5;

const TRANSITION_TABLE = {
  [SOCKET_STATES.CONNECTING]: {
    CONNECT_SUCCESS: SOCKET_STATES.ONLINE,
    CONNECT_ERROR: SOCKET_STATES.RECONNECTING,
    DISCONNECT: SOCKET_STATES.RECONNECTING,
    RESET: SOCKET_STATES.CONNECTING
  },
  [SOCKET_STATES.ONLINE]: {
    DISCONNECT: SOCKET_STATES.RECONNECTING,
    CONNECT_ERROR: SOCKET_STATES.RECONNECTING,
    RESET: SOCKET_STATES.CONNECTING
  },
  [SOCKET_STATES.RECONNECTING]: {
    CONNECT_SUCCESS: SOCKET_STATES.ONLINE,
    RECONNECT_ATTEMPT: SOCKET_STATES.RECONNECTING,
    CONNECT_ERROR: SOCKET_STATES.RECONNECTING,
    RETRIES_EXHAUSTED: SOCKET_STATES.OFFLINE,
    MANUAL_RETRY: SOCKET_STATES.CONNECTING,
    RESET: SOCKET_STATES.CONNECTING
  },
  [SOCKET_STATES.OFFLINE]: {
    MANUAL_RETRY: SOCKET_STATES.CONNECTING,
    RESET: SOCKET_STATES.CONNECTING
  }
};

export const createInitialSocketState = () => ({
  status: SOCKET_STATES.CONNECTING,
  retries: 0,
  hasConnectedOnce: false,
  lastTransition: null,
  blocked: false
});

export function socketReducer(state = createInitialSocketState(), action = {}) {
  const { type } = action;
  const allowedNext = TRANSITION_TABLE[state.status]?.[type];

  if (!allowedNext) {
    return { ...state, blocked: true };
  }

  if (type === 'RESET') {
    return createInitialSocketState();
  }

  if (type === 'MANUAL_RETRY') {
    return {
      ...state,
      status: SOCKET_STATES.CONNECTING,
      retries: 0,
      lastTransition: type,
      blocked: false
    };
  }

  if (type === 'CONNECT_SUCCESS') {
    return {
      ...state,
      status: SOCKET_STATES.ONLINE,
      retries: 0,
      hasConnectedOnce: true,
      lastTransition: type,
      blocked: false
    };
  }

  if (type === 'RETRIES_EXHAUSTED') {
    return {
      ...state,
      status: SOCKET_STATES.OFFLINE,
      retries: MAX_SOCKET_RETRIES,
      lastTransition: type,
      blocked: false
    };
  }

  if (type === 'RECONNECT_ATTEMPT' || type === 'CONNECT_ERROR' || type === 'DISCONNECT') {
    const nextRetries = state.status === SOCKET_STATES.ONLINE ? 1 : state.retries + 1;
    if (nextRetries >= MAX_SOCKET_RETRIES) {
      return {
        ...state,
        status: SOCKET_STATES.OFFLINE,
        retries: MAX_SOCKET_RETRIES,
        lastTransition: 'RETRIES_EXHAUSTED',
        blocked: false
      };
    }
    return {
      ...state,
      status: SOCKET_STATES.RECONNECTING,
      retries: nextRetries,
      lastTransition: type,
      blocked: false
    };
  }

  return {
    ...state,
    status: allowedNext,
    lastTransition: type,
    blocked: false
  };
}

export const getSocketBannerInfo = (socketState) => {
  if (!socketState || socketState.status === SOCKET_STATES.ONLINE) return null;

  if (socketState.status === SOCKET_STATES.CONNECTING && !socketState.hasConnectedOnce) {
    return {
      tone: 'connecting',
      text: 'Waking up the server, this can take ~40s...',
      canRetry: false
    };
  }

  if (socketState.status === SOCKET_STATES.RECONNECTING) {
    const attemptLabel = `(${socketState.retries}/${MAX_SOCKET_RETRIES})`;
    return {
      tone: 'reconnecting',
      text: !socketState.hasConnectedOnce
        ? `Waking up the server, this can take ~40s ${attemptLabel}...`
        : `Reconnecting to real-time server ${attemptLabel}...`,
      canRetry: true
    };
  }

  if (socketState.status === SOCKET_STATES.OFFLINE) {
    return {
      tone: 'offline',
      text: 'Offline — queued messages will send once connected.',
      canRetry: true
    };
  }

  return null;
};
