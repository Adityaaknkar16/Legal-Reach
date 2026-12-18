import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowUpRight } from 'lucide-react';
import { API_URL } from '../../config/env';
import { LawyerCardSkeleton } from '../Skeleton';
import SectionHeading from './SectionHeading';

const VerifiedLawyersSection = () => {
  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    axios
      .get(`${API_URL}/api/auth/lawyers`, { timeout: 45000 })
      .then((res) => {
        if (!active) return;
        setLawyers((Array.isArray(res.data) ? res.data : []).slice(0, 3));
      })
      .catch(() => {
        if (active) setLawyers([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="lr-section" id="lawyers" aria-labelledby="lawyers-heading">
      <div className="lr-container">
        <SectionHeading
          index="02"
          kicker="Verified directory"
          title={<span id="lawyers-heading">Approved advocates</span>}
          sub="Every advocate completes Bar Council credential review before appearing on LegalReach."
          action={
            <Link to="/find-lawyers" className="lr-link-arrow">
              Browse all lawyers <ArrowUpRight size={16} />
            </Link>
          }
        />

        {loading ? (
          <div className="lr-roster">
            {Array.from({ length: 3 }).map((_, idx) => (
              <LawyerCardSkeleton key={idx} />
            ))}
          </div>
        ) : lawyers.length === 0 ? (
          <div className="lr-empty" data-reveal>
            <span className="lr-empty-rule" />
            <h3>No verified advocates on record yet</h3>
            <p>Approved lawyers stored in the directory will be listed here.</p>
            <Link to="/lawyer-register" className="lr-btn is-outline">
              Apply as advocate <ArrowUpRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="lr-roster" data-reveal-group>
            {lawyers.map((lawyer, i) => {
              const initial = (lawyer.name || 'A').trim().charAt(0).toUpperCase();
              const avatarUrl = lawyer.profilePic || lawyer.profileImage || '';
              const exp =
                lawyer.experience !== undefined && String(lawyer.experience).trim()
                  ? `${lawyer.experience}${String(lawyer.experience).toLowerCase().includes('year') ? '' : ' yrs'}`
                  : 'Verified';

              return (
                <article key={lawyer._id} className="lr-roster-card">
                  <span className="lr-roster-index">{String(i + 1).padStart(2, '0')}</span>
                  <div className="lr-roster-avatar">
                    {avatarUrl ? <img src={avatarUrl} alt={lawyer.name} /> : initial}
                  </div>
                  <h3 className="lr-roster-name">{lawyer.name}</h3>
                  <p className="lr-roster-spec">{lawyer.specialization || 'General practice'}</p>
                  <dl className="lr-roster-meta">
                    {lawyer.city && (
                      <div>
                        <dt>City</dt>
                        <dd>{lawyer.city}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Experience</dt>
                      <dd>{exp}</dd>
                    </div>
                  </dl>
                  <Link to={`/lawyer/${lawyer._id}`} className="lr-roster-cta">
                    View profile <ArrowUpRight size={15} />
                  </Link>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};

export default VerifiedLawyersSection;
