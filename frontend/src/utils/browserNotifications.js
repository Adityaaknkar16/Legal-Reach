/**
 * Requests browser Notification permission safely when invoked from a user gesture.
 */
export const requestNotificationPermission = async () => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
};

/**
 * Displays a native browser notification only when permission is granted and the tab is unfocused.
 */
export const showDesktopNotification = (title, { body, tag, onClick } = {}) => {
  if (typeof window === 'undefined' || !('Notification' in window)) return null;
  if (!document.hidden || Notification.permission !== 'granted') return null;

  try {
    const notification = new Notification(title, {
      body,
      tag,
      silent: false
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore focus restriction
      }
      notification.close();
      onClick?.();
    };
    window.setTimeout(() => notification.close(), 7000);
    return notification;
  } catch {
    return null;
  }
};
