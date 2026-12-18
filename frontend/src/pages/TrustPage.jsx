import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import EditorialLayout from '../components/landing/EditorialLayout';

const CONTROLS = [
  {
    label: '01 · Advocate verification',
    title: 'Bar Council and KYC document review',
    desc: 'Registered lawyers provide their Bar Council enrollment number, State Bar Council, Aadhaar/PAN identifiers, and Sanad or Certificate of Practice documents for admin review before listing.'
  },
  {
    label: '02 · Access control',
    title: 'JWT-secured accounts and private rooms',
    desc: 'Client and advocate requests authenticate via signed JSON Web Tokens, with server-side participant checks on appointments, chat threads, files, and calls.'
  },
  {
    label: '03 · Conversation privacy',
    title: 'Client-side chat encryption and P2P calls',
    desc: 'Chat messages use browser WebCrypto ECDH P-256 + AES-256-GCM encryption, uploaded chat files encrypt client-side before transfer, and calls run peer-to-peer through WebRTC.'
  }
];

const ARCHITECTURE_FACTS = [
  'OTP registration verification and password resets hash one-time codes with HMAC-SHA256 before persistence',
  'Database fields holding Aadhaar, PAN, Bar Council registration numbers, office addresses, and appointment notes use server-side AES-256-GCM encryption at rest',
  'WebRTC voice and video calls encrypt signaling payloads with ECDH identity keys and use browser Insertable Streams frame encryption where supported',
  'Admin document previews issue short-lived 15-minute scoped docTokens instead of exposing session JWTs in image or PDF URLs',
  'Rate limiters protect authentication, OTP verification, Socket.IO messaging bursts, and contact submissions'
];

const TrustPage = () => {
  return (
    <EditorialLayout title="Trust & Privacy Controls">
      <section className="ep-hero" aria-labelledby="ep-trust-hero-title">
        <img src="/images/contact-scales-bw.jpg" alt="" aria-hidden="true" className="ep-hero-bg" />
        <div className="lp-container-narrow ep-hero-inner">
          <div className="ep-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Trust &amp; Privacy</span>
          </div>
          <h1 id="ep-trust-hero-title" className="ep-hero-title">
            Security, verification, and privacy controls in the platform
          </h1>
          <p className="ep-hero-sub">
            Only safeguards implemented and verifiable in the LegalReach codebase are listed on
            this page.
          </p>
          <div className="ep-hero-actions">
            <Link to="/privacy" className="lp-btn-burgundy">
              Read Privacy Policy
            </Link>
            <Link to="/terms" className="lp-btn-outline-dark">
              Read Terms of Service
            </Link>
          </div>
        </div>
      </section>

      <section className="ep-band is-stone" aria-labelledby="ep-pillars-title">
        <div className="lp-container-narrow">
          <div className="lp-section-head">
            <span className="lp-kicker">Core safeguards</span>
            <h2 id="ep-pillars-title" className="lp-section-title">
              Three layers protecting consultations
            </h2>
          </div>

          <div className="lp-trust-grid">
            {CONTROLS.map((item) => (
              <article key={item.label} className="lp-trust-item">
                <span className="lp-kicker">{item.label}</span>
                <h3 style={{ margin: '0 0 8px', fontSize: '19px' }}>{item.title}</h3>
                <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--lp-muted)' }}>{item.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ep-band" aria-labelledby="ep-impl-heading">
        <div className="lp-container-narrow ep-split">
          <div>
            <span className="lp-kicker">Code-verified details</span>
            <h2 id="ep-impl-heading" className="lp-section-title">
              How requests, documents, and calls are guarded
            </h2>
            <p className="lp-section-sub" style={{ marginBottom: '20px' }}>
              Participant authorization ensures chat history, call signaling, and encryption keys
              are accessible only to connected clients and advocates.
            </p>
            <ul className="ep-check-list">
              {ARCHITECTURE_FACTS.map((fact) => (
                <li key={fact}>
                  <Check size={16} aria-hidden="true" style={{ color: 'var(--lp-burgundy)', flexShrink: 0, marginTop: '3px' }} />
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          </div>

          <aside className="ep-checklist-box">
            <h3>Platform notice</h3>
            <p style={{ fontSize: '13.5px', color: 'var(--lp-muted)', marginTop: 0 }}>
              LegalReach connects you with lawyers; it does not provide legal advice itself. Legal
              opinions and representation are provided exclusively by independent Bar-verified
              advocates you choose to consult.
            </p>
            <div className="ep-hero-actions">
              <Link to="/find-lawyers" className="lp-btn-burgundy">
                <span>Find a lawyer</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link to="/contact" className="lp-btn-outline-dark">
                Contact support
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </EditorialLayout>
  );
};

export default TrustPage;
