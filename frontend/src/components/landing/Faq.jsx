import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useReveal } from './useReveal';

const FAQS = [
  {
    q: 'How do I pick a lawyer?',
    a: 'Filter the directory by legal specialization, city, and minimum years of experience. Open any profile to review Bar Council registration details and practice bio before requesting a slot.'
  },
  {
    q: 'How much does a consultation cost?',
    a: 'Consultation fees depend on the advocate and the nature of your matter. Standard upfront pricing filters are not displayed yet, so please confirm consultation fees directly with the advocate before proceeding.'
  },
  {
    q: 'Is a video call private?',
    a: 'Yes. Only you and the advocate in your consultation can join your call room. Voice and video calls connect your browsers directly without being recorded on our servers.'
  },
  {
    q: 'Can I send documents?',
    a: 'Yes. Inside your consultation thread you can attach PDF or image files up to 10 MB. Your files and messages are encrypted on your device before they are uploaded.'
  },
  {
    q: 'Does it work on my phone?',
    a: 'Yes. LegalReach runs on mobile and desktop browsers so you can browse profiles, book slots, message, and join calls directly from your phone.'
  },
  {
    q: 'Is this legal advice?',
    a: 'LegalReach connects you with lawyers; it does not provide legal advice itself. Legal advice comes solely from the Bar-verified advocate you choose to consult.'
  },
  {
    q: 'How do lawyers get verified?',
    a: 'Advocates register with their Bar Council enrollment number, State Bar Council, ID details, and Sanad or Certificate of Practice documents. Every application is reviewed before the profile goes live.'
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
