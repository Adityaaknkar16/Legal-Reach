export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
export const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || API_URL).replace(/\/+$/, '');

export const TURN_URL = (import.meta.env.VITE_TURN_URL || '').trim();
export const TURN_USERNAME = (import.meta.env.VITE_TURN_USERNAME || '').trim();
export const TURN_CREDENTIAL = (import.meta.env.VITE_TURN_CREDENTIAL || '').trim();
