import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useReveal } from './useReveal';

const TRUST_ITEMS = [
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
    desc: 'Chat messages and uploaded case documents use client-side AES-256-GCM encryption before delivery, and voice or video calls run peer-to-peer through WebRTC.'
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
            Controls implemented in the platform today
          </h2>
          <p className="lp-section-sub">
            Only capabilities verified in the LegalReach codebase are listed below.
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
            <span>View detailed security controls</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default Trust;
