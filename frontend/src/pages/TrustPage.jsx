import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import EditorialLayout from '../components/landing/EditorialLayout';

const CONTROLS = [
  {
    label: '01 · Advocate verification',
    title: 'Bar Council and document review',
    desc: 'Every registered lawyer submits their Bar Council enrollment number, State Bar Council, ID details, and Sanad or Practice Certificate for verification before appearing in the directory.'
  },
  {
    label: '02 · Private access',
    title: 'Protected accounts and private rooms',
    desc: 'Signed-in participant checks confirm that only you and your selected advocate can view appointments, chat threads, shared documents, or consultation calls.'
  },
  {
    label: '03 · Conversation privacy',
    title: 'Encrypted messages and direct calls',
    desc: 'Messages and uploaded case files are encrypted on your device before delivery, and voice or video calls connect your browsers directly.'
  }
];

const ARCHITECTURE_FACTS = [
  'One-time email verification codes confirm account ownership before sign-up or password resets',
  'Sensitive identity fields such as Aadhaar, PAN, Bar Council registration numbers, office addresses, and appointment notes are encrypted before storage',
  'Voice and video consultations connect directly between you and your advocate rather than being recorded on our servers',
  'Verification documents inspected during lawyer onboarding open through short-lived temporary links rather than public URLs',
  'Automatic request limits help prevent spam or repeated sign-in attempts across login, messaging, and support forms'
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
            Verification, privacy, and confidential care at every step
          </h1>
          <p className="ep-hero-sub">
            Clear, practical safeguards that keep your identity, case files, and conversations
            private.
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
            <span className="lp-kicker">Everyday protection</span>
            <h2 id="ep-impl-heading" className="lp-section-title">
              How your messages, documents, and calls stay private
            </h2>
            <p className="lp-section-sub" style={{ marginBottom: '20px' }}>
              Strict access checks ensure only connected clients and advocates can open their
              shared consultation messages, files, and calls.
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
