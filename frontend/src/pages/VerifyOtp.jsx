import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle, KeyRound, RotateCw, ArrowLeft, Mail } from 'lucide-react';
import { API_URL } from '../config/env';
import StairsLoader from '../components/common/StairsLoader';
import '../styles/AuthTheme.css';

const VerifyOtp = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [countdown, setCountdown] = useState(60);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [countdown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim()
        })
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess('Email verified successfully! Redirecting to login...');
        setTimeout(() => {
          navigate('/login');
        }, 1500);
      } else {
        setError(data.message || 'Invalid or expired OTP. Please try again.');
      }
    } catch (err) {
      console.error(err);
      setError('Unable to connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!email || !email.trim()) {
      setError('Please enter your email address to resend the code.');
      return;
    }

    setError('');
    setSuccess('');
    setResending(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/resend-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() })
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess('A fresh 6-digit OTP has been sent to your email.');
        setCountdown(60);
      } else {
        setError(data.message || 'Failed to resend OTP. Please try again.');
      }
    } catch (err) {
      console.error('Resend error:', err);
      setError('Unable to resend OTP. Please check your internet connection.');
    } finally {
      setResending(false);
    }
  };

  return (
    <main className="lr-auth-page">
      <div className="lr-auth-single-card" style={{ textAlign: 'center' }}>
        <div className="lr-auth-badge-circle">
          <KeyRound size={24} />
        </div>

        <h1 className="lr-auth-heading">Verify your account</h1>
        <p className="lr-auth-sub">
          Enter the one-time verification code sent to your email address to secure your account.
        </p>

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
            <label htmlFor="lr-otp-email">Email Address</label>
            <div className="lr-auth-input-wrap">
              <Mail size={16} className="lr-auth-input-icon" aria-hidden="true" />
              <input
                id="lr-otp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="lr-auth-input has-icon"
              />
            </div>
          </div>

          <div className="lr-auth-field">
            <label htmlFor="lr-otp-code">OTP Code</label>
            <input
              id="lr-otp-code"
              type="text"
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              required
              maxLength={6}
              className="lr-auth-input lr-auth-otp-input"
            />
          </div>

          <button type="submit" disabled={loading} className="btn fx-97 is-solid is-block">
            <span className="btn-label">
              {loading && <StairsLoader size="xs" decorative />}
              <span>{loading ? 'Verifying...' : 'Verify Account'}</span>
            </span>
          </button>
        </form>

        <div
          style={{
            marginTop: '22px',
            paddingTop: '16px',
            borderTop: '1px solid rgba(11, 15, 14, 0.08)',
            fontSize: '13.5px',
            color: '#55605a'
          }}
        >
          <span>Didn&apos;t receive the code? </span>
          {countdown > 0 ? (
            <span style={{ fontWeight: 600, color: '#8e9892' }}>Resend in {countdown}s</span>
          ) : (
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resending}
              className="btn fx-97 is-sm"
              style={{ marginTop: '8px' }}
            >
              <span className="btn-label">
                {resending ? <StairsLoader size="xs" decorative /> : <RotateCw size={13} />}
                <span>{resending ? 'Sending...' : 'Resend Code'}</span>
              </span>
            </button>
          )}
        </div>

        <div style={{ marginTop: '14px' }}>
          <Link to="/signup" className="lr-auth-back-pill" style={{ marginBottom: 0 }}>
            <ArrowLeft size={14} /> Back to Sign Up
          </Link>
        </div>
      </div>
    </main>
  );
};

export default VerifyOtp;
