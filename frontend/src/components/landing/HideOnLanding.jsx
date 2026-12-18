import { useLocation } from 'react-router-dom';

const EDITORIAL_ROUTES = new Set([
  '/',
  '/how-it-works',
  '/practice-areas',
  '/for-lawyers',
  '/trust',
  '/about',
  '/faq',
  '/contact',
  '/privacy',
  '/terms'
]);

const HideOnLanding = ({ children }) => {
  const { pathname } = useLocation();
  if (EDITORIAL_ROUTES.has(pathname)) return null;
  return children;
};

export default HideOnLanding;
