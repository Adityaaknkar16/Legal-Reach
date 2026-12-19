import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_URL } from '../../config/env';
import { useReveal } from './useReveal';

const FeatureBlock = () => {
  const { ref, revealClass } = useReveal();
  const [form, setForm] = useState({
    name: '',
    lastName: '',
    phone: '',
    email: '',
    message: ''
  });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const fullName = [form.name.trim(), form.lastName.trim()].filter(Boolean).join(' ').slice(0, 100);
    const trimmedEmail = form.email.trim();
    const rawMsg = form.message.trim();
    const fullMessage = form.phone.trim() ? `Phone: ${form.phone.trim()}\n\n${rawMsg}` : rawMsg;

    if (fullName.length < 2) {
      setError('Please enter your first name (at least 2 characters).');
      return;
    }
    if (fullMessage.length < 10) {
      setError('Please write a brief message (at least 10 characters).');
      return;
    }

    try {
      setSending(true);
      await axios.post(
        `${API_URL}/api/contact`,
        {
          name: fullName,
          email: trimmedEmail,
          topic: 'General enquiry',
          message: fullMessage.slice(0, 3000)
        },
        { timeout: 45000 }
      );
      setSubmitted(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'We could not send your inquiry right now. Please email support@legalreach.in directly.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact-band" className="lp-contact-band" aria-labelledby="lp-contact-title">
      <img
        src="/images/contact-scales-bw.jpg"
        alt=""
        aria-hidden="true"
        className="lp-contact-bg-photo"
      />
      <div className="lp-contact-light-scrim" aria-hidden="true" />

      <div ref={ref} className={`lp-container-narrow lp-contact-grid ${revealClass}`}>
        <div className="lp-contact-spacer" aria-hidden="true" />

        <div className="lp-contact-form-col">
          <h2 id="lp-contact-title" className="lp-contact-heading">
            Contact Us
          </h2>
          <p className="lp-contact-subheading">
            Use our online consultation &amp; support inquiry form
          </p>

          {submitted ? (
            <div className="lp-contact-success" role="status">
              <p>
                Thank you, <strong>{form.name}</strong>. Your inquiry details are ready — browse
                verified advocates in our directory or sign in to message an advocate directly.
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' }}>
                <Link to="/find-lawyers" className="lp-btn-burgundy">
                  Browse Directory
                </Link>
                <button
                  type="button"
                  className="lp-btn-outline-dark"
                  onClick={() => {
                    setSubmitted(false);
                    setForm({ name: '', lastName: '', phone: '', email: '', message: '' });
                  }}
                >
                  Send another
                </button>
              </div>
            </div>
          ) : (
            <form className="lp-editorial-form" onSubmit={handleSubmit}>
              <div className="lp-form-field">
                <label htmlFor="lp-cf-name">First Name</label>
                <input
                  id="lp-cf-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="First Name"
                />
              </div>

              <div className="lp-form-field">
                <label htmlFor="lp-cf-last">Last Name</label>
                <input
                  id="lp-cf-last"
                  type="text"
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                  placeholder="Last Name"
                />
              </div>

              <div className="lp-form-row-2">
                <div className="lp-form-field">
                  <label htmlFor="lp-cf-phone">Phone Number</label>
                  <input
                    id="lp-cf-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Phone Number"
                  />
                </div>
                <div className="lp-form-field">
                  <label htmlFor="lp-cf-email">Email</label>
                  <input
                    id="lp-cf-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="Email Address"
                  />
                </div>
              </div>

              <div className="lp-form-field">
                <label htmlFor="lp-cf-msg">Your Message</label>
                <textarea
                  id="lp-cf-msg"
                  rows={4}
                  required
                  minLength={10}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Briefly describe your legal question or city..."
                />
              </div>

              {error && (
                <p role="alert" style={{ margin: 0, fontSize: '12.5px', color: 'var(--lp-burgundy)' }}>
                  {error}
                </p>
              )}

              <div className="lp-form-footer-row">
                <span className="lp-form-note">
                  Do not include privileged case details here. Share them only inside a private room.
                </span>
                <button type="submit" className="btn fx-97 is-solid" disabled={sending}>
                  <span className="btn-label">{sending ? 'Sending...' : 'Send Message'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export default FeatureBlock;
