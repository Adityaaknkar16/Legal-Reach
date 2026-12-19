import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  User,
  Scale,
  AlertCircle,
  CheckCircle2,
  Mail,
  Lock,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';
import { API_URL } from '../config/env';
import StairsLoader from '../components/common/StairsLoader';
import BrandCrest from '../components/common/BrandCrest';
import '../styles/AuthTheme.css';

const Signup = () => {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState('client');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRoleClick = (role) => {
    if (role === 'lawyer') {
      navigate('/lawyer-register');
    } else {
      setSelectedRole('client');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    const cleanEmail = formData.email.trim().toLowerCase();

    try {
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name.trim(),
          email: cleanEmail,
          password: formData.password,
          role: 'client'
        })
      });
      const data = await res.json();

      if (res.ok) {
        setSuccess('OTP sent to your email. Redirecting to verification...');
        setTimeout(() => {
          navigate('/verify-otp', { state: { email: cleanEmail } });
        }, 1500);
      } else {
        setError(data.message || 'Signup failed. Please try again.');
      }
    } catch (err) {
      console.error(err);
      setError('Unable to connect to server. Please try again later.');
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
              <span>Create Account</span>
            </span>
            <h2>Start confidential consultations in minutes.</h2>
            <p>
              Register as a Client to connect with verified advocates, or choose Lawyer to complete
              Bar Council onboarding.
            </p>

            <div className="lr-auth-features">
              <div className="lr-auth-feat-item">
                <span className="lr-auth-feat-icon">
                  <ShieldCheck size={15} />
                </span>
                <span>OTP-verified account security</span>
              </div>
              <div className="lr-auth-feat-item">
                <span className="lr-auth-feat-icon">
                  <Lock size={15} />
                </span>
                <span>End-to-end encrypted consultations</span>
              </div>
            </div>
          </div>

          <div className="lr-auth-aside-foot">
            Practicing advocates are reviewed against Bar Council credentials before activation.
          </div>
        </aside>

        <section className="lr-auth-main" aria-label="Sign up form">
          <h1 className="lr-auth-heading">Create your client account</h1>
          <p className="lr-auth-sub">
            Get private access to verified lawyers, encrypted calls, and document management.
          </p>

          <div className="lr-auth-role-tabs" role="tablist" aria-label="Account role">
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === 'client'}
              className={`lr-auth-role-btn ${selectedRole === 'client' ? 'is-active' : ''}`}
              onClick={() => handleRoleClick('client')}
            >
              <User size={15} /> Client
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedRole === 'lawyer'}
              className="lr-auth-role-btn"
              onClick={() => handleRoleClick('lawyer')}
            >
              <Scale size={15} /> Lawyer
            </button>
          </div>

          {error && (
            <div className="lr-auth-alert is-error" role="alert">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="lr-auth-alert is-success" role="status">
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="lr-auth-form">
            <div className="lr-auth-field">
              <label htmlFor="lr-signup-name">Full Name</label>
              <div className="lr-auth-input-wrap">
                <User size={16} className="lr-auth-input-icon" aria-hidden="true" />
                <input
                  id="lr-signup-name"
                  name="name"
                  placeholder="Enter your full name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  className="lr-auth-input has-icon"
                />
              </div>
            </div>

            <div className="lr-auth-field">
              <label htmlFor="lr-signup-email">Email Address</label>
              <div className="lr-auth-input-wrap">
                <Mail size={16} className="lr-auth-input-icon" aria-hidden="true" />
                <input
                  id="lr-signup-email"
                  name="email"
                  type="email"
                  placeholder="name@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className="lr-auth-input has-icon"
                />
              </div>
            </div>

            <div className="lr-auth-field">
              <label htmlFor="lr-signup-password">Password</label>
              <div className="lr-auth-input-wrap">
                <Lock size={16} className="lr-auth-input-icon" aria-hidden="true" />
                <input
                  id="lr-signup-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 6 characters"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  className="lr-auth-input has-icon has-toggle"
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

            <button type="submit" disabled={loading} className="btn fx-97 is-solid is-block">
              <span className="btn-label">
                {loading && <StairsLoader size="xs" decorative />}
                <span>{loading ? 'Creating Account...' : 'Sign Up as Client'}</span>
                {!loading && <ArrowRight size={16} />}
              </span>
            </button>
          </form>

          <p className="lr-auth-footer-note">
            Already have an account?{' '}
            <Link to="/login" className="lr-auth-link">
              Sign in
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
};

export default Signup;
