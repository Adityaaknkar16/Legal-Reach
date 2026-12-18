import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useReveal } from './useReveal';

const FAQS = [
  {
    q: 'How do I pick a lawyer?',
    a: 'Filter the directory by legal specialization, city, and minimum years of experience. Open any profile to review Bar Council registration details and bio before requesting a slot.'
  },
  {
    q: 'How much does a consultation cost?',
    a: '[Placeholder: Consultation fee filtering and upfront per-session pricing are not yet implemented in the platform. Confirm fee expectations directly with the advocate before proceeding.]'
  },
  {
    q: 'Is a video call private?',
    a: 'Live voice and video consultations run peer-to-peer between your browser and your advocate over WebRTC, and call rooms check JWT authentication so only session participants can join.'
  },
  {
    q: 'Can I send documents?',
    a: 'Yes. Inside your consultation thread you can attach PDF or image files up to 10 MB. Attachments and chat text are encrypted on your device with AES-256-GCM before upload.'
  },
  {
    q: 'Does it work on my phone?',
    a: 'Yes. LegalReach runs in mobile and desktop browsers and adapts layouts down to 375px phone screens with touch-sized controls.'
  },
  {
    q: 'Is this legal advice?',
    a: 'LegalReach connects you with lawyers; it does not provide legal advice itself. Any legal guidance comes solely from the advocate you consult.'
  },
  {
    q: 'How do lawyers get verified?',
    a: 'Advocates register with their Bar Council enrollment number, State Bar Council, KYC details, and Sanad or Certificate of Practice PDFs. An administrator reviews and approves documents before the profile appears publicly.'
  }
];

const Faq = () => {
  const [openIndex, setOpenIndex] = useState(0);
  const { ref, revealClass } = useReveal();

  return (
    <section id="faq" className="lp-section" aria-labelledby="lp-faq-title">
      <div ref={ref} className={`lp-container ${revealClass}`}>
        <div className="lp-section-head">
          <span className="lp-kicker">Questions</span>
          <h2 id="lp-faq-title" className="lp-section-title">
            Frequently asked questions
          </h2>
          <p className="lp-section-sub">
            Clear answers about advocate verification, privacy, and how consultations run.
          </p>
        </div>

        <div className="lp-faq-list">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `lp-faq-panel-${idx}`;
            const buttonId = `lp-faq-btn-${idx}`;

            return (
              <div key={item.q} className="lp-faq-item">
                <h3 style={{ margin: 0 }}>
                  <button
                    id={buttonId}
                    type="button"
                    className="lp-faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={18}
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
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="lp-faq-answer"
                    style={{ display: 'block' }}
                  >
                    <p style={{ margin: 0 }}>{item.a}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: '20px' }}>
          <Link to="/faq" className="lp-practice-text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span>Open standalone FAQ page</span>
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
};

export default Faq;
