import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  AlertCircle,
  Mail,
  Lock,
  ShieldCheck,
  Video,
  MessageSquare,
  ArrowRight
} from 'lucide-react';
import { API_URL } from '../config/env';
import { initSocket } from '../utils/socket';
import { requestNotificationPermission } from '../utils/browserNotifications';
import { ensureE2eeIdentity } from '../utils/cryptoUtils';
import StairsLoader from '../components/common/StairsLoader';
import BrandCrest from '../components/common/BrandCrest';
import '../styles/AuthTheme.css';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await axios.post(`${API_URL}/api/auth/login`, { email, password });

      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      initSocket(res.data.token);
      ensureE2eeIdentity(res.data.user?._id, res.data.token).catch(() => {});
      requestNotificationPermission();

      if (res.data.user.role === 'admin') {
        navigate('/admin-panel');
      } else if (res.data.user.role === 'lawyer') {
        navigate('/lawyer-dashboard');
      } else {
        navigate('/user-dashboard');
      }
    } catch (err) {
      console.error('Login error:', err.response?.data || err.message);
      setError(
        err.response?.data?.message || 'Invalid credentials. Please verify your email and password.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="lr-auth-page">
      <div className="lr-auth-split-card">
        <aside className="lr-auth-aside">
          <div>
            <span className="lr-auth-brand-pill">
              <BrandCrest size={20} fallback="scale" />
              <span>LegalReach Workspace</span>
            </span>
            <h2>Welcome back to private counsel.</h2>
            <p>
              Sign in to access your encrypted messages, booked consultation slots, and verified
              legal documents.
            </p>

            <div className="lr-auth-features">
              <div className="lr-auth-feat-item">
                <span className="lr-auth-feat-icon">
                  <Lock size={15} />
                </span>
                <span>End-to-end encrypted real-time chat</span>
              </div>
              <div className="lr-auth-feat-item">
                <span className="lr-auth-feat-icon">
                  <Video size={15} />
                </span>
                <span>Private voice &amp; video consultations</span>
              </div>
              <div className="lr-auth-feat-item">
                <span className="lr-auth-feat-icon">
                  <ShieldCheck size={15} />
                </span>
                <span>Bar Council verified advocates</span>
              </div>
              <div className="lr-auth-feat-item">
                <span className="lr-auth-feat-icon">
                  <MessageSquare size={15} />
                </span>
                <span>Organized case vault &amp; appointment logs</span>
              </div>
            </div>
          </div>

          <div className="lr-auth-aside-foot">
            Your sign-in session and private consultation messages stay protected.
          </div>
        </aside>

        <section className="lr-auth-main" aria-label="Sign in form">
          <h1 className="lr-auth-heading">Welcome back to Legal-Reach</h1>
          <p className="lr-auth-sub">Sign in to access your consultations, messages, and case vault.</p>

          {error && (
            <div className="lr-auth-alert is-error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="lr-auth-form">
            <div className="lr-auth-field">
              <label htmlFor="lr-login-email">Email Address</label>
              <div className="lr-auth-input-wrap">
                <Mail size={16} className="lr-auth-input-icon" aria-hidden="true" />
                <input
                  id="lr-login-email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="lr-auth-input has-icon"
                  required
                />
              </div>
            </div>

            <div className="lr-auth-field">
              <label htmlFor="lr-login-password">Password</label>
              <div className="lr-auth-input-wrap">
                <Lock size={16} className="lr-auth-input-icon" aria-hidden="true" />
                <input
                  id="lr-login-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="lr-auth-input has-icon has-toggle"
                  required
                />
                <button
                  type="button"
                  className="lr-auth-eye-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="lr-auth-row-between">
              <Link to="/forgot-password" className="lr-auth-link">
                Forgot password?
              </Link>
            </div>

            <button type="submit" disabled={loading} className="btn fx-97 is-solid is-block">
              <span className="btn-label">
                {loading && <StairsLoader size="xs" decorative />}
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                {!loading && <ArrowRight size={16} />}
              </span>
            </button>
          </form>

          <p className="lr-auth-footer-note">
            New to LegalReach?{' '}
            <Link to="/signup" className="lr-auth-link">
              Create an account
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
};

export default Login;
