import { useLocation } from 'react-router-dom';

const HideOnLanding = ({ children }) => {
  const { pathname } = useLocation();
  if (pathname === '/') return null;
  return children;
};

export default HideOnLanding;
