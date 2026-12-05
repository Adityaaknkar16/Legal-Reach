import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ShieldCheck, MapPin, Briefcase, ArrowRight, Scale } from 'lucide-react';
import { API_URL } from '../../config/env';
import { LawyerCardSkeleton } from '../Skeleton';

/**
 * Displays verified advocates fetched live from /api/auth/lawyers in MongoDB.
 */
const VerifiedLawyersSection = () => {
  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    axios
      .get(`${API_URL}/api/auth/lawyers`, { timeout: 6000 })
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res.data) ? res.data : [];
        setLawyers(rows.slice(0, 3));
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
      <div className="lr-home-container">
        <div className="lr-section-header">
          <div>
            <span className="lr-section-kicker">Verified Directory</span>
            <h2 id="lawyers-heading" className="lr-section-title">
              Connect With Approved Advocates
            </h2>
            <p className="lr-section-sub">
              Every advocate completes Bar Council credential review before appearing in LegalReach.
            </p>
          </div>
          <Link to="/find-lawyers" className="lr-outline-pill-link">
            Browse all lawyers <ArrowRight size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="lr-lawyers-grid">
            {Array.from({ length: 3 }).map((_, idx) => (
              <LawyerCardSkeleton key={idx} />
            ))}
          </div>
        ) : lawyers.length === 0 ? (
          <div
            style={{
              background: '#ffffff',
              border: '1px solid rgba(11, 15, 14, 0.08)',
              borderRadius: '24px',
              padding: '36px 24px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '10px'
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: '#e8f1ec',
                color: '#166534',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Scale size={22} />
            </div>
            <h3 style={{ margin: 0, fontSize: '18px' }}>No verified advocates in directory yet</h3>
            <p style={{ margin: 0, color: '#55605a', fontSize: '14px', maxWidth: '460px' }}>
              Verified lawyers stored in the database appear here once approved.
            </p>
            <Link to="/lawyer-register" className="lr-outline-pill-link" style={{ marginTop: '6px' }}>
              Apply as Advocate <ArrowRight size={14} />
            </Link>
          </div>
        ) : (
          <div className="lr-lawyers-grid">
            {lawyers.map((lawyer) => {
              const initial = (lawyer.name || 'A').trim().charAt(0).toUpperCase();
              const avatarUrl = lawyer.profilePic || lawyer.profileImage || '';
              const expLabel =
                lawyer.experience !== undefined &&
                lawyer.experience !== null &&
                String(lawyer.experience).trim()
                  ? `${lawyer.experience}${
                      String(lawyer.experience).toLowerCase().includes('year') ? '' : ' yrs exp'
                    }`
                  : 'Verified Practice';

              return (
                <article key={lawyer._id} className="lr-lawyer-home-card">
                  <div className="lr-lawyer-card-head">
                    <div className="lr-lawyer-avatar">
                      {avatarUrl ? <img src={avatarUrl} alt={lawyer.name} /> : initial}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 600 }}>
                        {lawyer.name}
                      </h3>
                      <span className="lr-verified-chip">
                        <ShieldCheck size={12} /> Bar Verified
                      </span>
                    </div>
                  </div>

                  <div className="lr-lawyer-meta-row">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Briefcase size={14} /> {lawyer.specialization || 'General Practice'}
                    </span>
                    {lawyer.city && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={14} /> {lawyer.city}
                      </span>
                    )}
                    <span>· {expLabel}</span>
                  </div>

                  <Link to={`/lawyer/${lawyer._id}`} className="lr-lawyer-card-cta">
                    View Profile & Book <ArrowRight size={15} />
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
