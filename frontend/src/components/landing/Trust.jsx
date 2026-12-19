import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useReveal } from './useReveal';

const TRUST_ITEMS = [
  {
    label: '01 · Advocate verification',
    title: 'Bar Council and document review',
    desc: 'Every advocate provides their Bar Council enrollment number, State Bar Council details, and Practice Certificate for review before their profile goes live.'
  },
  {
    label: '02 · Private access',
    title: 'Only your session participants enter',
    desc: 'Account sign-in and room checks ensure only you and the advocate you choose can view your appointments, shared files, chat messages, or calls.'
  },
  {
    label: '03 · Confidential conversations',
    title: 'Private messages, files, and calls',
    desc: 'Messages, voice notes, and attached documents are encrypted on your device before sending, and voice or video calls connect your browsers directly.'
  }
];

const Trust = () => {
  const { ref, revealClass } = useReveal();

  return (
    <section id="trust" className="lp-section lp-section--soft" aria-labelledby="lp-trust-title">
      <div ref={ref} className={`lp-container ${revealClass}`}>
        <div className="lp-section-head">
          <span className="lp-kicker">Trust &amp; privacy</span>
          <h2 id="lp-trust-title" className="lp-section-title">
            Built for confidential legal consultations
          </h2>
          <p className="lp-section-sub">
            Clear safeguards protect your identity, case files, and conversations at every step.
          </p>
        </div>

        <div className="lp-trust-grid">
          {TRUST_ITEMS.map((item) => (
            <article key={item.label} className="lp-trust-item">
              <span className="lp-kicker">{item.label}</span>
              <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 600 }}>{item.title}</h3>
              <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.6, color: 'var(--lp-muted)' }}>
                {item.desc}
              </p>
            </article>
          ))}
        </div>

        <div style={{ marginTop: '22px' }}>
          <Link to="/trust" className="lp-practice-text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span>Read how we protect your privacy</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default Trust;
