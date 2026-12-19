import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Lock
} from 'lucide-react';
import { API_URL } from '../config/env';
import StairsLoader from '../components/common/StairsLoader';
import '../styles/AuthTheme.css';

const ForgotPassword = () => {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email) {
      setError('Please enter your registered email address.');
      return;
    }

    try {
      setLoading(true);
      const res = await axios.post(`${API_URL}/api/auth/forgot-password`, { email });
      setSuccess(res.data.message || 'OTP sent to your email.');
      setStep(2);
    } catch (err) {
      console.error('Forgot password error:', err);
      setError(err.response?.data?.message || 'Failed to send OTP. Please check your email.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!otp || otp.trim().length !== 6) {
      setError('Please enter the valid 6-digit OTP sent to your email.');
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    try {
      setLoading(true);
      const res = await axios.post(`${API_URL}/api/auth/reset-password`, {
        email,
        otp: otp.trim(),
        newPassword
      });

      setSuccess(res.data.message || 'Password reset successfully! Redirecting to login...');
      setTimeout(() => {
        navigate('/login');
      }, 2000);
    } catch (err) {
      console.error('Reset password error:', err);
      setError(err.response?.data?.message || 'Failed to reset password. Please check your OTP.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="lr-auth-page">
      <div className="lr-auth-single-card">
        <Link to="/login" className="lr-auth-back-pill">
          <ArrowLeft size={15} /> Back to Login
        </Link>

        <div style={{ textAlign: 'center' }}>
          <div className="lr-auth-badge-circle">
            <KeyRound size={24} />
          </div>
          <h1 className="lr-auth-heading">Reset your password</h1>
          <p className="lr-auth-sub">
            {step === 1
              ? "Enter the email associated with your account and we'll send you a reset link."
              : `Enter the 6-digit code sent to ${email} and choose a new password.`}
          </p>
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

        {step === 1 ? (
          <form onSubmit={handleSendOtp} className="lr-auth-form">
            <div className="lr-auth-field">
              <label htmlFor="lr-fp-email">Email Address</label>
              <div className="lr-auth-input-wrap">
                <Mail size={16} className="lr-auth-input-icon" aria-hidden="true" />
                <input
                  id="lr-fp-email"
                  type="email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="lr-auth-input has-icon"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn fx-97 is-solid is-block" disabled={loading}>
              <span className="btn-label">
                {loading && <StairsLoader size="xs" decorative />}
                <span>{loading ? 'Sending Code...' : 'Send Verification Code'}</span>
              </span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="lr-auth-form">
            <div className="lr-auth-field">
              <label htmlFor="lr-fp-otp">6-Digit Verification Code (OTP)</label>
              <input
                id="lr-fp-otp"
                type="text"
                placeholder="123456"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="lr-auth-input lr-auth-otp-input"
                required
              />
            </div>

            <div className="lr-auth-field">
              <label htmlFor="lr-fp-newpass">New Password</label>
              <div className="lr-auth-input-wrap">
                <Lock size={16} className="lr-auth-input-icon" aria-hidden="true" />
                <input
                  id="lr-fp-newpass"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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

            <div className="lr-auth-field">
              <label htmlFor="lr-fp-confirm">Confirm New Password</label>
              <div className="lr-auth-input-wrap">
                <Lock size={16} className="lr-auth-input-icon" aria-hidden="true" />
                <input
                  id="lr-fp-confirm"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="lr-auth-input has-icon"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn fx-97 is-solid is-block" disabled={loading}>
              <span className="btn-label">
                {loading && <StairsLoader size="xs" decorative />}
                <span>{loading ? 'Updating Password...' : 'Reset Password'}</span>
              </span>
            </button>

            <div style={{ textAlign: 'center' }}>
              <button
                type="button"
                className="btn fx-97 is-sm"
                onClick={handleSendOtp}
                disabled={loading}
              >
                <span className="btn-label">Resend OTP</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
};

export default ForgotPassword;
