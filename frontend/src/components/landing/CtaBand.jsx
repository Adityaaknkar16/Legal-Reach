import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useReveal } from './useReveal';

const CtaBand = () => {
  const { ref, revealClass } = useReveal();

  return (
    <section className="lp-section lp-section--soft" aria-labelledby="lp-cta-title">
      <div ref={ref} className={`lp-container ${revealClass}`}>
        <div className="lp-cta-band">
          <div style={{ maxWidth: '540px' }}>
            <h2 id="lp-cta-title" className="lp-section-title" style={{ marginBottom: '10px' }}>
              Ready to speak with a verified advocate?
            </h2>
            <p className="lp-section-sub" style={{ margin: 0 }}>
              Search lawyers by practice area and city, request a time slot, and consult directly
              from your browser.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            <Link to="/find-lawyers" className="lp-btn-primary">
              <span>Find a lawyer</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/lawyer-register" className="lp-btn-secondary">
              Join as a lawyer
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CtaBand;
