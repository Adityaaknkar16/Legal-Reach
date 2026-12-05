import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Scale,
  Building2,
  Home,
  ShieldAlert,
  Briefcase,
  ArrowRight,
  X
} from 'lucide-react';

const PRACTICE_AREAS = [
  {
    title: 'Family Law',
    filterValue: 'Family Law',
    Icon: Users,
    iconColor: '#1d4ed8',
    iconBg: '#eff6ff',
    desc: 'Divorce, child custody, alimony, and mutual settlement guidance.',
    details:
      'Connect with compassionate family law specialists handling divorce proceedings, child custody agreements, maintenance settlements, adoption documentation, and domestic protection orders.'
  },
  {
    title: 'Criminal Defense',
    filterValue: 'Criminal Defense',
    Icon: Scale,
    iconColor: '#b91c1c',
    iconBg: '#fef2f2',
    desc: 'Bail applications, FIR quashing, trial defense, and white-collar defense.',
    details:
      'Urgent legal representation for anticipatory and regular bail matters, criminal trials, appeal representation, and safeguarding constitutional rights during investigations.'
  },
  {
    title: 'Corporate Law',
    filterValue: 'Corporate Law',
    Icon: Building2,
    iconColor: '#6d28d9',
    iconBg: '#f5f3ff',
    desc: 'Incorporation, commercial contracts, M&A, and founder compliance.',
    details:
      'Protect your company with vetted corporate counsel covering shareholder agreements, SaaS/vendor contract drafting, regulatory compliance, fundraising, and dispute resolution.'
  },
  {
    title: 'Property Law',
    filterValue: 'Property Law',
    Icon: Home,
    iconColor: '#047857',
    iconBg: '#ecfdf5',
    desc: 'Title verification, real estate disputes, leases, and RERA claims.',
    details:
      'Safeguard property investments through title due diligence, partition suits, landlord-tenant mediation, possession recovery, and conveyance deeds.'
  },
  {
    title: 'Civil & Cyber Disputes',
    filterValue: 'Civil Litigation',
    Icon: ShieldAlert,
    iconColor: '#b45309',
    iconBg: '#fffbeb',
    desc: 'Recovery suits, injunctions, digital fraud, and defamation notices.',
    details:
      'Experienced litigators for civil recovery suits, legal notices, contractual injunctions, identity theft reporting, and online financial fraud remedies.'
  },
  {
    title: 'Labor & Employment',
    filterValue: 'Labor & Employment Law',
    Icon: Briefcase,
    iconColor: '#0e7490',
    iconBg: '#ecfeff',
    desc: 'Wrongful termination, severance review, and POSH compliance.',
    details:
      'Trusted workplace counsel advising on employment contracts, unpaid dues, severance negotiations, non-compete clauses, and workplace grievance redressal.'
  }
];

/**
 * Interactive 6-area legal practice showcase backed by a native accessible dialog modal.
 */
const PracticeSection = () => {
  const [selected, setSelected] = useState(null);
  const dialogRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected && !dialog.open) {
      dialog.showModal();
    } else if (!selected && dialog.open) {
      dialog.close();
    }
  }, [selected]);

  const handleBrowsePractice = () => {
    if (!selected) return;
    const target = selected.filterValue;
    setSelected(null);
    navigate('/find-lawyers', { state: { filterSpecialization: target } });
  };

  return (
    <section className="lr-section" id="services" aria-labelledby="practice-heading">
      <div className="lr-home-container">
        <div className="lr-section-header">
          <div>
            <span className="lr-section-kicker">Practice Areas</span>
            <h2 id="practice-heading" className="lr-section-title">
              Legal Expertise Across Core Domains
            </h2>
            <p className="lr-section-sub">
              Explore specialized legal services or click any category to preview consultation scope.
            </p>
          </div>
        </div>

        <div className="lr-practice-grid">
          {PRACTICE_AREAS.map((area) => {
            const Icon = area.Icon;
            return (
              <button
                key={area.title}
                type="button"
                className="lr-practice-card"
                onClick={() => setSelected(area)}
              >
                <div
                  className="lr-practice-icon"
                  style={{ backgroundColor: area.iconBg, color: area.iconColor }}
                >
                  <Icon size={24} />
                </div>
                <h3>{area.title}</h3>
                <p>{area.desc}</p>
                <span className="lr-practice-link-hint">
                  Explore scope <ArrowRight size={14} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="lr-practice-dialog"
        aria-labelledby="practice-modal-title"
        onClose={() => setSelected(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setSelected(null);
        }}
      >
        {selected && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  className="lr-practice-icon"
                  style={{
                    backgroundColor: selected.iconBg,
                    color: selected.iconColor,
                    marginBottom: 0
                  }}
                >
                  <selected.Icon size={22} />
                </div>
                <h3 id="practice-modal-title" style={{ margin: 0, fontSize: '20px' }}>
                  {selected.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close practice details"
                style={{
                  border: 'none',
                  background: '#f3f5f4',
                  width: '34px',
                  height: '34px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ margin: '0 0 22px', color: '#55605a', lineHeight: 1.6, fontSize: '14.5px' }}>
              {selected.details}
            </p>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setSelected(null)}
                style={{
                  border: '1px solid rgba(11, 15, 14, 0.14)',
                  background: '#ffffff',
                  color: '#0b0f0e',
                  borderRadius: '9999px',
                  padding: '10px 18px',
                  fontFamily: 'inherit',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleBrowsePractice}
                style={{
                  border: 'none',
                  background: '#0b0f0e',
                  color: '#ffffff',
                  borderRadius: '9999px',
                  padding: '10px 20px',
                  fontFamily: 'inherit',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                Find Lawyers <ArrowRight size={15} />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
};

export default PracticeSection;
