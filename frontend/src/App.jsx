import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import FooterSection from './components/home/FooterSection';
import { ToastProvider } from './context/ToastContext';
import { CallProvider } from './context/CallContext';
import ShortcutHelpModal from './components/common/ShortcutHelpModal';
import LandingPage from './pages/LandingPage';
import HowItWorksPage from './pages/HowItWorksPage';
import PracticeAreasPage from './pages/PracticeAreasPage';
import ForLawyersPage from './pages/ForLawyersPage';
import TrustPage from './pages/TrustPage';
import HideOnLanding from './components/landing/HideOnLanding';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ServicePage from './pages/ServicePage';
import LawyerDashboard from './pages/LawyerDashboard';
import ChatPage from './pages/ChatPage';
import About from './components/About';
import Signup from './pages/Signup';
import VerifyOtp from './pages/VerifyOtp';
import VoiceCall from './pages/VoiceCall';
import LawyerRegister from './pages/LawyerRegister';
import AdminPanel from './pages/AdminPanel';
import FindLawyers from './pages/FindLawyers';
import LawyerDetails from './pages/LawyerDetails';
import UserDashboard from './pages/UserDashboard';
import ForgotPassword from './pages/ForgotPassword';
import EditProfile from './pages/EditProfile';
import Privacy from './pages/Privacy';
import Terms from './pages/Terms';
import Faq from './pages/Faq';
import Contact from './pages/Contact';
import AssistantPage from './pages/AssistantPage';
import AssistantWidget from './components/assistant/AssistantWidget';
import NotFound from './pages/NotFound';

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const App = () => {
  return (
    <Router>
      <ScrollToTop />
      <ToastProvider>
        <ShortcutHelpModal />
        <CallProvider>
          <HideOnLanding>
            <Navbar />
          </HideOnLanding>
          <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/practice-areas" element={<PracticeAreasPage />} />
        <Route path="/for-lawyers" element={<ForLawyersPage />} />
        <Route path="/trust" element={<TrustPage />} />
        <Route path="/app" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/register" element={<Register />} />
        <Route path="/service" element={<ServicePage />} />
        <Route path="/lawyer-dashboard" element={<LawyerDashboard />} />
        <Route path="/about" element={<About />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/voice-Call" element={<VoiceCall />} />
        <Route path="/voice-call" element={<VoiceCall />} />
        <Route path="/user-dashboard" element={<UserDashboard />} />
        <Route path="/edit-profile" element={<EditProfile />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/lawyer-register" element={<LawyerRegister />} />
        <Route path="/admin-panel" element={<AdminPanel />} />
        <Route path="/find-lawyers" element={<FindLawyers />} />
        <Route path="/lawyer/:id" element={<LawyerDetails />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/faq" element={<Faq />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/assistant" element={<AssistantPage />} />
        <Route path="/chatbot" element={<AssistantPage />} />
        <Route path="*" element={<NotFound />} />
          </Routes>
          <HideOnLanding>
            <FooterSection />
          </HideOnLanding>
          <AssistantWidget />
        </CallProvider>
      </ToastProvider>
    </Router>
  );
};

export default App;