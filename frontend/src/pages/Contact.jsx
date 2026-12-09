import React, { useState } from 'react';
import axios from 'axios';
import { Mail, Phone, MapPin } from 'lucide-react';
import { API_URL } from '../config/env';
import './LegalPages.css';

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
      await axios.post(`${API_URL}/api/contact`, form, { timeout: 15000 });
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
    <main className="lr-doc">
      <div className="lr-doc-container">
        <span className="lr-doc-kicker">Contact</span>
        <h1>Talk to our team</h1>
        <p className="lr-doc-lede">
          Questions about an account, an advocate application or something not working? Write to
          us and we will get back to you.
        </p>

        <div className="lr-contact-grid">
          <div className="lr-contact-card">
            <h3>
              <Mail size={16} /> Email
            </h3>
            <p>
              <a href="mailto:support@legalreach.in">support@legalreach.in</a>
            </p>
          </div>
          <div className="lr-contact-card">
            <h3>
              <Phone size={16} /> Phone
            </h3>
            <p>
              <a href="tel:+912048509200">+91 20 4850 9200</a>
            </p>
          </div>
          <div className="lr-contact-card">
            <h3>
              <MapPin size={16} /> Offices
            </h3>
            <p>Pune · Mumbai · Delhi · Bangalore, India</p>
          </div>
          <div className="lr-contact-card">
            <h3>Response time</h3>
            <p>Within one business day, Monday to Friday.</p>
          </div>
        </div>

        {status === 'submitted' ? (
          <p className="lr-doc-lede">
            Thanks — your message has been captured. Our team will reply at the email you provided.
          </p>
        ) : (
          <form className="lr-contact-form" onSubmit={handleSubmit}>
            <div className="lr-contact-row">
              <div className="lr-contact-field">
                <label htmlFor="contact-name">Your name</label>
                <input id="contact-name" required value={form.name} onChange={update('name')} />
              </div>
              <div className="lr-contact-field">
                <label htmlFor="contact-email">Email</label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={form.email}
                  onChange={update('email')}
                />
              </div>
            </div>
            <div className="lr-contact-field">
              <label htmlFor="contact-topic">Topic</label>
              <select id="contact-topic" value={form.topic} onChange={update('topic')}>
                <option>General enquiry</option>
                <option>Account or login issue</option>
                <option>Advocate verification</option>
                <option>Privacy or security</option>
                <option>Report a problem</option>
              </select>
            </div>
            <div className="lr-contact-field">
              <label htmlFor="contact-message">Message</label>
              <textarea
                id="contact-message"
                required
                value={form.message}
                onChange={update('message')}
              />
            </div>
            <p className="lr-contact-note">
              Do not include privileged case details in this form. Share them only inside a case
              room after connecting with an advocate.
            </p>
            <div>
              <button type="submit" className="lr-doc-btn is-solid" disabled={sending}>
                {sending ? 'Sending...' : 'Send message'}
              </button>
            </div>
            {error && (
              <p className="lr-contact-note" role="alert">
                {error}
              </p>
            )}
          </form>
        )}
      </div>
    </main>
  );
};

export default Contact;
