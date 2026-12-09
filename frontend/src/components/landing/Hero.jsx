import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Phone, Video } from 'lucide-react';

const Hero = () => {
  return (
    <section className="lp-hero" aria-labelledby="lp-hero-title">
      <div className="lp-container lp-hero-grid">
        <div>
          <span className="lp-hero-eyebrow">
            <span className="lp-hero-dot" aria-hidden="true" />
            <span>Bar-verified Indian advocates</span>
          </span>

          <h1 id="lp-hero-title" className="lp-hero-title">
            Find a Bar-verified lawyer, and consult online.
          </h1>

          <p className="lp-hero-sub">
            Filter advocates by specialization, city, and experience, request an appointment, and
            speak over private chat or video.
          </p>

          <div className="lp-cta-row">
            <Link to="/find-lawyers" className="lp-btn-primary">
              <span>Find a lawyer</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/lawyer-register" className="lp-btn-secondary">
              Join as a lawyer
            </Link>
          </div>
        </div>

        <aside
          className="lp-browser-frame"
          role="img"
          aria-label="Static non-interactive preview of LegalReach consultation chat with Adv. Meera Kulkarni and Aarav Sharma"
        >
          <div className="lp-browser-top">
            <div className="lp-browser-dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <span style={{ fontSize: '12px', color: 'var(--lp-muted)' }}>legalreach / chat</span>
            <span className="lp-preview-pill">Preview</span>
          </div>

          <div className="lp-mock-chat-shell" aria-hidden="true">
            <div className="lp-mock-sidebar">
              <div className="lp-mock-conv is-active">
                <span className="lp-mock-avatar">MK</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>Adv. Meera Kulkarni</div>
                  <div style={{ fontSize: '11px', color: 'var(--lp-muted)' }}>Property Law</div>
                </div>
              </div>
              <div className="lp-mock-conv">
                <span className="lp-mock-avatar">RD</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>Adv. Rohan Deshmukh</div>
                  <div style={{ fontSize: '11px', color: 'var(--lp-muted)' }}>Corporate Law</div>
                </div>
              </div>
              <div className="lp-mock-conv">
                <span className="lp-mock-avatar">AI</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600 }}>Adv. Ananya Iyer</div>
                  <div style={{ fontSize: '11px', color: 'var(--lp-muted)' }}>Family Law</div>
                </div>
              </div>
            </div>

            <div className="lp-mock-thread">
              <div className="lp-mock-head">
                <strong>Adv. Meera Kulkarni · Online</strong>
                <span style={{ display: 'inline-flex', gap: '8px', color: 'var(--lp-muted)' }}>
                  <Phone size={14} />
                  <Video size={14} />
                </span>
              </div>

              <div className="lp-mock-bubble is-peer">
                Hello Aarav. Please upload the draft property agreement before our slot.
              </div>
              <div className="lp-mock-bubble is-me">
                Uploaded here. Please check Clause 4 on notice period.
              </div>
              <div className="lp-mock-file" style={{ alignSelf: 'flex-end' }}>
                <FileText size={14} />
                <span>lease_draft_review.pdf · 1.4 MB</span>
              </div>
              <div className="lp-mock-bubble is-peer">
                Reviewed Clause 4. Ready to walk you through changes on our video call.
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};

export default Hero;
