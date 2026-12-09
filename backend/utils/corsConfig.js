const normalizeOrigin = (value) =>
  String(value || '')
    .trim()
    .replace(/\/+$/, '');

export const getAllowedOrigins = () => {
  const configured = process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(',').map(normalizeOrigin).filter(Boolean)
    : ['http://localhost:5173', 'http://localhost:5174'];

  const extra = [
    process.env.RENDER_EXTERNAL_URL,
    process.env.BACKEND_URL
  ]
    .map(normalizeOrigin)
    .filter(Boolean);

  return Array.from(new Set([...configured, ...extra]));
};

export const isOriginAllowed = (origin) => {
  if (!origin) return true;
  return getAllowedOrigins().includes(normalizeOrigin(origin));
};

export const applyOriginCors = (req, res) => {
  const origin = req.headers.origin;
  if (origin && isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', normalizeOrigin(origin));
    res.setHeader('Vary', 'Origin');
  }
};
