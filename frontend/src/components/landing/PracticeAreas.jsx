import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { useReveal } from './useReveal';

const AREAS = [
  {
    name: 'Criminal Law',
    query: 'Criminal Defense',
    desc: 'Bail applications, FIR matters, defense counsel, and criminal appeals.'
  },
  {
    name: 'Civil Law',
    query: 'Civil Litigation',
    desc: 'Property disputes, recovery claims, injunctions, and contract enforcement.'
  },
  {
    name: 'Corporate Law',
    query: 'Corporate Law',
    desc: 'Company compliance, commercial agreements, governance, and advisory.'
  },
  {
    name: 'Family Law',
    query: 'Family Law',
    desc: 'Divorce filings, child custody, maintenance, and family settlements.'
  },
  {
    name: 'Intellectual Property',
    query: 'Intellectual Property Law',
    desc: 'Trademark registration, copyright protection, licensing, and disputes.'
  },
  {
    name: 'Cyber Law',
    query: 'Cyber Law',
    desc: 'Online fraud, digital evidence, IT Act compliance, and account recovery.'
  }
];

const PracticeAreas = () => {
  const { ref, revealClass } = useReveal();

  return (
    <section id="practice-areas" className="lp-section" aria-labelledby="lp-practice-title">
      <div ref={ref} className={`lp-container ${revealClass}`}>
        <div className="lp-section-head">
          <span className="lp-kicker">Practice areas</span>
          <h2 id="lp-practice-title" className="lp-section-title">
            Browse advocates by specialization
          </h2>
          <p className="lp-section-sub">
            Select a legal category below to open the directory pre-filtered for your matter.
          </p>
        </div>

        <div className="lp-practice-grid">
          {AREAS.map((area) => (
            <Link
              key={area.query}
              to={`/find-lawyers?specialization=${encodeURIComponent(area.query)}`}
              className="lp-practice-link"
            >
              <div className="lp-practice-title">
                <span>{area.name}</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </div>
              <p className="lp-practice-desc">{area.desc}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PracticeAreas;
