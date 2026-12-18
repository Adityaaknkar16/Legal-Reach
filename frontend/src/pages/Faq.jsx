import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import EditorialLayout from '../components/landing/EditorialLayout';

const FAQ_ITEMS = [
  {
    q: 'How are advocates verified?',
    a: 'Every advocate provides their Bar Council enrollment number, State Bar Council details, KYC numbers, and Sanad or Certificate of Practice PDFs during registration. An administrator reviews these documents before the profile appears publicly in the directory.'
  },
  {
    q: 'How do I pick a lawyer?',
    a: 'Open the Verified Directory and filter by specialization, city, experience, or name. Inspect Bar Council credentials and chambers details on any advocate profile before booking a slot.'
  },
  {
    q: 'Are messages and calls private?',
    a: 'Yes. Consultation chat and uploaded attachments use client-side WebCrypto ECDH P-256 and AES-256-GCM encryption before delivery. Live voice and video calls run peer-to-peer over WebRTC with JWT participant checks.'
  },
  {
    q: 'How much does a consultation cost?',
    a: '[Placeholder: Consultation fee filtering and upfront per-session pricing are not yet implemented in the platform. Confirm fee expectations directly with the advocate before proceeding.]'
  },
  {
    q: 'Can I share documents before the consultation?',
    a: 'Yes. Inside encrypted chat you can attach PDF or image files up to 10 MB, and in the Case Documents Vault you can store or share petitions, notices, contracts, and evidence files up to 20 MB.'
  },
  {
    q: 'How do I join as an advocate?',
    a: 'Complete the advocate application at Join as Advocate and upload your Sanad, Certificate of Practice, and government ID. Once an admin approves your application, you receive confirmation by email.'
  },
  {
    q: 'Can I use LegalReach on my phone?',
    a: 'Yes. All landing, directory, booking, chat, and WebRTC consultation views adapt cleanly down to mobile phone viewports.'
  },
  {
    q: 'Is this legal advice?',
    a: 'LegalReach connects you with lawyers; it does not provide legal advice itself. Legal advice is provided solely by the independent Bar-verified advocate you consult.'
  }
];

const Faq = () => {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <EditorialLayout title="Frequently Asked Questions">
      <section className="ep-hero" aria-labelledby="ep-faq-page-title">
        <img src="/images/card-columns.jpg" alt="" aria-hidden="true" className="ep-hero-bg" />
        <div className="lp-container-narrow ep-hero-inner">
          <div className="ep-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>FAQ</span>
          </div>
          <h1 id="ep-faq-page-title" className="ep-hero-title">
            Frequently Asked Questions
          </h1>
          <p className="ep-hero-sub">
            Clear answers about Bar Council verification, chat &amp; video privacy, scheduling, and
            how LegalReach operates.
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
        </div>
      </section>

      <section className="ep-band is-stone" aria-labelledby="ep-faq-list-heading">
        <div className="lp-container-narrow">
          <div className="lp-section-head">
            <span className="lp-kicker">Support reference</span>
            <h2 id="ep-faq-list-heading" className="lp-section-title">
              Common questions from citizens and advocates
            </h2>
          </div>

          <div className="lp-faq-list" style={{ maxWidth: '820px' }}>
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              const panelId = `ep-faq-panel-${idx}`;
              const btnId = `ep-faq-btn-${idx}`;

              return (
                <div key={item.q} className="lp-faq-item">
                  <h3 style={{ margin: 0 }}>
                    <button
                      id={btnId}
                      type="button"
                      className="lp-faq-trigger"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        size={17}
                        aria-hidden="true"
                        style={{
                          flexShrink: 0,
                          transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                          transition: 'transform 150ms ease'
                        }}
                      />
                    </button>
                  </h3>
                  {isOpen && (
                    <div id={panelId} role="region" aria-labelledby={btnId} className="lp-faq-answer">
                      <p style={{ margin: 0 }}>{item.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </EditorialLayout>
  );
};

export default Faq;
