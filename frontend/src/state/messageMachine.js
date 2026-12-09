export const MESSAGE_STATES = {
  DRAFT: 'draft',
  SENDING: 'sending',
  SENT: 'sent',
  DELIVERED: 'delivered',
  READ: 'read',
  FAILED: 'failed'
};

const MESSAGE_TRANSITIONS = {
  [MESSAGE_STATES.DRAFT]: {
    SUBMIT: MESSAGE_STATES.SENDING,
    QUEUE_OFFLINE: MESSAGE_STATES.SENDING
  },
  [MESSAGE_STATES.SENDING]: {
    ACK_SENT: MESSAGE_STATES.SENT,
    MARK_DELIVERED: MESSAGE_STATES.DELIVERED,
    MARK_READ: MESSAGE_STATES.READ,
    ACK_FAILED: MESSAGE_STATES.FAILED
  },
  [MESSAGE_STATES.SENT]: {
    MARK_DELIVERED: MESSAGE_STATES.DELIVERED,
    MARK_READ: MESSAGE_STATES.READ
  },
  [MESSAGE_STATES.DELIVERED]: {
    MARK_READ: MESSAGE_STATES.READ
  },
  [MESSAGE_STATES.READ]: {},
  [MESSAGE_STATES.FAILED]: {
    RETRY: MESSAGE_STATES.SENDING
  }
};

export function createInitialMessageState(status = MESSAGE_STATES.DRAFT) {
  const normalized = Object.values(MESSAGE_STATES).includes(status)
    ? status
    : MESSAGE_STATES.DRAFT;
  return {
    status: normalized,
    blocked: false,
    lastTransition: null
  };
}

export function transitionMessageStatus(currentStatus, event) {
  const from = Object.values(MESSAGE_STATES).includes(currentStatus)
    ? currentStatus
    : MESSAGE_STATES.DRAFT;
  const next = MESSAGE_TRANSITIONS[from]?.[event];
  if (!next) {
    return from;
  }
  return next;
}

export function messageReducer(state = createInitialMessageState(), action = {}) {
  const nextStatus = MESSAGE_TRANSITIONS[state.status]?.[action.type];
  if (!nextStatus) {
    return { ...state, blocked: true };
  }
  return {
    status: nextStatus,
    blocked: false,
    lastTransition: action.type
  };
}

export function getMessageTickMeta(status) {
  switch (status) {
    case MESSAGE_STATES.SENDING:
      return { icon: 'clock', color: '#8e9892', label: 'Sending message' };
    case MESSAGE_STATES.SENT:
      return { icon: 'check', color: '#8e9892', label: 'Sent' };
    case MESSAGE_STATES.DELIVERED:
      return { icon: 'check-double', color: '#8e9892', label: 'Delivered' };
    case MESSAGE_STATES.READ:
      return { icon: 'check-double', color: '#3fbf6a', label: 'Read' };
    case MESSAGE_STATES.FAILED:
      return { icon: 'failed', color: '#dc2626', label: 'Failed, tap to retry' };
    default:
      return { icon: 'none', color: '#8e9892', label: 'Draft' };
  }
}
