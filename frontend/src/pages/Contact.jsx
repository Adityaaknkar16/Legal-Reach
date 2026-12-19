import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { API_URL } from '../config/env';
import CustomSelect from '../components/common/CustomSelect';
import EditorialLayout from '../components/landing/EditorialLayout';
import StairsLoader from '../components/common/StairsLoader';

const Contact = () => {
  const [form, setForm] = useState({ name: '', email: '', topic: 'General enquiry', message: '' });
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const update = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await axios.post(`${API_URL}/api/contact`, form, { timeout: 45000 });
      setStatus('submitted');
    } catch (err) {
      setError(
        err.response?.data?.message || 'We could not send your message. Please try again.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <EditorialLayout title="Contact">
      <section className="ep-hero" aria-labelledby="ep-contact-page-title">
        <img src="/images/contact-scales-bw.jpg" alt="" aria-hidden="true" className="ep-hero-bg" />
        <div className="lp-container-narrow ep-hero-inner">
          <div className="ep-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Contact</span>
          </div>
          <h1 id="ep-contact-page-title" className="ep-hero-title">
            Talk to the LegalReach Team
          </h1>
          <p className="ep-hero-sub">
            Questions about account verification, advocate onboarding, or platform support? Send a
            message below or reach us directly.
          </p>
        </div>
      </section>

      <section className="ep-band" aria-label="Support channels and contact form">
        <div className="lp-container-narrow">
          <div className="ep-contact-cards">
            <div className="ep-contact-card">
              <h3>
                <Mail size={15} aria-hidden="true" /> Email
              </h3>
              <p>
                <a href="mailto:support@legalreach.in">support@legalreach.in</a>
              </p>
            </div>
            <div className="ep-contact-card">
              <h3>
                <Phone size={15} aria-hidden="true" /> Phone
              </h3>
              <p>
                <a href="tel:+912048509200">+91 20 4850 9200</a>
              </p>
            </div>
            <div className="ep-contact-card">
              <h3>
                <MapPin size={15} aria-hidden="true" /> Coverage
              </h3>
              <p>Pune · Mumbai · Delhi · Bengaluru, India</p>
            </div>
            <div className="ep-contact-card">
              <h3>
                <Clock size={15} aria-hidden="true" /> Support Hours
              </h3>
              <p>Mon - Sat · 09:00 - 20:00 IST</p>
            </div>
          </div>

          <div className="ep-split">
            <div className="ep-checklist-box">
              <span className="lp-kicker">Before you write</span>
              <h3>Confidentiality reminder</h3>
              <p style={{ margin: '0 0 12px', fontSize: '13.5px', color: 'var(--lp-muted)', lineHeight: 1.65 }}>
                This support form reaches platform operations, not an independent advocate. Do not
                share privileged case evidence or confidential facts here.
              </p>
              <p style={{ margin: '0 0 18px', fontSize: '13.5px', color: 'var(--lp-muted)', lineHeight: 1.65 }}>
                To speak privately with legal counsel, pick a verified advocate in the directory and
                start an encrypted consultation room.
              </p>
              <Link to="/find-lawyers" className="lp-btn-outline-dark">
                Browse Verified Directory
              </Link>
            </div>

            <div style={{ background: 'var(--lp-stone)', border: '1px solid var(--lp-border)', padding: '28px' }}>
              {status === 'submitted' ? (
                <div className="lp-contact-success" role="status">
                  <p style={{ margin: '0 0 14px' }}>
                    Thank you. Your inquiry has been received, and our support team will reply at{' '}
                    <strong>{form.email}</strong>.
                  </p>
                  <button
                    type="button"
                    className="lp-btn-burgundy"
                    onClick={() => {
                      setStatus(null);
                      setForm({ name: '', email: '', topic: 'General enquiry', message: '' });
                    }}
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form className="lp-editorial-form" onSubmit={handleSubmit}>
                  <div className="lp-form-row-2">
                    <div className="lp-form-field">
                      <label htmlFor="contact-name">Your Name</label>
                      <input
                        id="contact-name"
                        required
                        minLength={2}
                        value={form.name}
                        onChange={update('name')}
                        placeholder="Full name"
                      />
                    </div>
                    <div className="lp-form-field">
                      <label htmlFor="contact-email">Email Address</label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={form.email}
                        onChange={update('email')}
                        placeholder="name@example.com"
                      />
                    </div>
                  </div>

                  <div className="lp-form-field">
                    <label htmlFor="contact-topic">Topic</label>
                    <CustomSelect
                      id="contact-topic"
                      name="topic"
                      value={form.topic}
                      onChange={update('topic')}
                      options={[
                        'General enquiry',
                        'Account or login issue',
                        'Advocate verification',
                        'Privacy or security',
                        'Report a problem'
                      ]}
                    />
                  </div>

                  <div className="lp-form-field">
                    <label htmlFor="contact-message">Message</label>
                    <textarea
                      id="contact-message"
                      rows={4}
                      required
                      minLength={10}
                      value={form.message}
                      onChange={update('message')}
                      placeholder="Write your question (at least 10 characters)..."
                    />
                  </div>

                  {error && (
                    <p role="alert" style={{ margin: 0, fontSize: '12.5px', color: 'var(--lp-burgundy)' }}>
                      {error}
                    </p>
                  )}

                  <div className="lp-form-footer-row">
                    <span className="lp-form-note">
                      Replies usually arrive within one business day.
                    </span>
                    <button type="submit" className="btn fx-97 is-solid" disabled={sending}>
                      <span className="btn-label">
                        {sending && <StairsLoader size="xs" decorative />}
                        <span>{sending ? 'Sending...' : 'Send message'}</span>
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </EditorialLayout>
  );
};

export default Contact;
