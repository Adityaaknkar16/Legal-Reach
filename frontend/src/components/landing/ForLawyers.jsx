import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useReveal } from './useReveal';

const BENEFITS = [
  {
    title: 'Verified Bar Council profile',
    body: 'Provide your Bar Council enrollment number, state bar details, and supporting documents so clients see approved credentials.'
  },
  {
    title: 'Clear request dashboard',
    body: 'Accept, decline, or propose another date for incoming video, voice, and in-person appointment requests in one view.'
  },
  {
    title: 'Virtual chamber for clients',
    body: 'Conduct live browser video calls and keep client case files organized in an encrypted consultation thread.'
  }
];

const ForLawyers = () => {
  const { ref, revealClass } = useReveal();

  return (
    <section id="for-lawyers" className="lp-section lp-charcoal-band" aria-labelledby="lp-lawyers-title">
      <div ref={ref} className={`lp-container-narrow ${revealClass}`}>
        <div className="lp-section-head">
          <span className="lp-kicker">For advocates</span>
          <h2 id="lp-lawyers-title" className="lp-section-title">
            Manage your online practice in one workspace
          </h2>
          <p className="lp-section-sub">
            Present your credentials, control your schedule, and consult clients without sharing
            personal phone numbers.
          </p>
        </div>

        <div className="lp-lawyer-grid">
          {BENEFITS.map((benefit) => (
            <article key={benefit.title} className="lp-lawyer-card">
              <h3>{benefit.title}</h3>
              <p>{benefit.body}</p>
            </article>
          ))}
        </div>

        <div className="ep-hero-actions">
          <Link to="/lawyer-register" className="btn fx-97 is-burgundy">
            <span className="btn-label">
              <span>Join as a lawyer</span>
              <ArrowRight size={15} aria-hidden="true" />
            </span>
          </Link>
          <Link to="/for-lawyers" className="btn fx-97 is-light">
            <span className="btn-label">Read advocate guide</span>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default ForLawyers;
