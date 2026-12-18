import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, CheckCircle2, User, Mail, Lock, ArrowRight } from 'lucide-react';
import { API_URL } from '../config/env';
import CustomSelect from '../components/common/CustomSelect';
import '../styles/AuthTheme.css';

const Register = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'client',
    specialization: ''
  });

  const navigate = useNavigate();

  const handleChange = (e) => {
    if (e.target.name === 'role' && e.target.value === 'lawyer') {
      navigate('/lawyer-register');
      return;
    }
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (formData.role === 'lawyer') {
      navigate('/lawyer-register');
      return;
    }
    setError('');
    setSuccess('');
    setLoading(true);

    const cleanEmail = formData.email.trim().toLowerCase();

    try {
      await axios.post(`${API_URL}/api/auth/register`, {
        ...formData,
        name: formData.name.trim(),
        email: cleanEmail
      });
      setSuccess('Registration successful! OTP sent to your email.');
      setTimeout(() => {
        navigate('/verify-otp', { state: { email: cleanEmail } });
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Error registering. User might already exist.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="lr-auth-page">
      <div className="lr-auth-single-card">
        <h1 className="lr-auth-heading">Create Account</h1>
        <p className="lr-auth-sub">Register to receive your email verification OTP.</p>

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

        <form onSubmit={handleRegister} className="lr-auth-form">
          <div className="lr-auth-field">
            <label htmlFor="lr-reg-name">Full Name</label>
            <div className="lr-auth-input-wrap">
              <User size={16} className="lr-auth-input-icon" aria-hidden="true" />
              <input
                id="lr-reg-name"
                name="name"
                type="text"
                placeholder="Full Name"
                onChange={handleChange}
                className="lr-auth-input has-icon"
                required
              />
            </div>
          </div>

          <div className="lr-auth-field">
            <label htmlFor="lr-reg-email">Email Address</label>
            <div className="lr-auth-input-wrap">
              <Mail size={16} className="lr-auth-input-icon" aria-hidden="true" />
              <input
                id="lr-reg-email"
                name="email"
                type="email"
                placeholder="Email Address"
                onChange={handleChange}
                className="lr-auth-input has-icon"
                required
              />
            </div>
          </div>

          <div className="lr-auth-field">
            <label htmlFor="lr-reg-password">Password</label>
            <div className="lr-auth-input-wrap">
              <Lock size={16} className="lr-auth-input-icon" aria-hidden="true" />
              <input
                id="lr-reg-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Password"
                onChange={handleChange}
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
            <label htmlFor="lr-reg-role">Account Role</label>
            <CustomSelect
              id="lr-reg-role"
              name="role"
              value={formData.role}
              onChange={handleChange}
              options={[
                { value: 'client', label: 'I am a Client' },
                { value: 'lawyer', label: 'I am a Lawyer' }
              ]}
            />
          </div>

          {formData.role === 'lawyer' && (
            <div className="lr-auth-field">
              <label htmlFor="lr-reg-spec">Specialization</label>
              <input
                id="lr-reg-spec"
                name="specialization"
                type="text"
                placeholder="Specialization (e.g. Criminal, Family)"
                onChange={handleChange}
                className="lr-auth-input"
              />
            </div>
          )}

          <button type="submit" disabled={loading} className="lr-auth-submit">
            <span>{loading ? 'Creating Account...' : 'Register'}</span>
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>

        <p className="lr-auth-footer-note">
          Already have an account?{' '}
          <Link to="/login" className="lr-auth-link">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
};

export default Register;
