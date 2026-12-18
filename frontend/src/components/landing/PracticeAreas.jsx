import React from 'react';
import { Link } from 'react-router-dom';
import { useReveal } from './useReveal';

const AREAS_COL_1 = [
  { name: 'Family Law', query: 'Family Law', note: 'national & regional' },
  { name: 'Criminal Defense', query: 'Criminal Defense' },
  { name: 'Corporate Law', query: 'Corporate Law' },
  { name: 'Property Law', query: 'Property Law' },
  { name: 'Civil Litigation', query: 'Civil Litigation' }
];

const AREAS_COL_2 = [
  { name: 'Cyber Law', query: 'Cyber Law' },
  { name: 'Labor & Employment', query: 'Labor & Employment Law' },
  { name: 'Intellectual Property', query: 'Intellectual Property Law' },
  { name: 'Taxation & Compliance', query: 'Tax Law' },
  { name: 'Consumer Law', query: 'Consumer Law' }
];

const PracticeAreas = () => {
  const { ref, revealClass } = useReveal();

  return (
    <section id="practice-areas" className="lp-practice-band" aria-labelledby="lp-practice-title">
      <div ref={ref} className={`lp-container-narrow ${revealClass}`}>
        <div className="lp-practice-split">
          <div className="lp-practice-quote-box">
            <div className="lp-practice-lead">
              <span className="lp-dropcap-med" aria-hidden="true">S</span>
              <h2 id="lp-practice-title">
                eeking a qualified and Bar-verified advocate for your legal matter?
              </h2>
            </div>
            <p className="lp-practice-subnote">
              LegalReach connects you with verified specialists across these practice areas &rarr;{' '}
              <Link to="/practice-areas" className="lp-practice-text-link">
                View all categories
              </Link>
            </p>
          </div>

          <div className="lp-practice-lists">
            <ul>
              {AREAS_COL_1.map((area) => (
                <li key={area.name}>
                  <Link
                    to={`/find-lawyers?specialization=${encodeURIComponent(area.query)}`}
                    className="lp-practice-text-link"
                  >
                    {area.name}
                  </Link>
                  {area.note && <span className="lp-practice-note"> {area.note}</span>}
                </li>
              ))}
            </ul>

            <ul>
              {AREAS_COL_2.map((area) => (
                <li key={area.name}>
                  <Link
                    to={`/find-lawyers?specialization=${encodeURIComponent(area.query)}`}
                    className="lp-practice-text-link"
                  >
                    {area.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PracticeAreas;
