import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SectionHeading from './SectionHeading';

const PRACTICE_AREAS = [
  {
    title: 'Family Law',
    filterValue: 'Family Law',
    desc: 'Divorce, child custody, alimony and mutual settlement.',
    details:
      'Divorce proceedings, child custody agreements, maintenance settlements, adoption documentation and domestic protection orders.'
  },
  {
    title: 'Criminal Defense',
    filterValue: 'Criminal Defense',
    desc: 'Bail applications, FIR quashing and trial defense.',
    details:
      'Anticipatory and regular bail, criminal trials, appeal representation, and safeguarding constitutional rights during investigation.'
  },
  {
    title: 'Corporate Law',
    filterValue: 'Corporate Law',
    desc: 'Incorporation, commercial contracts and M&A.',
    details:
      'Shareholder agreements, vendor and SaaS contracts, regulatory compliance, fundraising and dispute resolution.'
  },
  {
    title: 'Property Law',
    filterValue: 'Property Law',
    desc: 'Title verification, real estate disputes and RERA.',
    details:
      'Title due diligence, partition suits, landlord-tenant mediation, possession recovery and conveyance deeds.'
  },
  {
    title: 'Civil & Cyber Disputes',
    filterValue: 'Civil Litigation',
    desc: 'Recovery suits, injunctions and digital fraud.',
    details:
      'Recovery suits, legal notices, contractual injunctions, identity theft reporting and online financial fraud remedies.'
  },
  {
    title: 'Labor & Employment',
    filterValue: 'Labor & Employment Law',
    desc: 'Termination, severance review and POSH compliance.',
    details:
      'Employment contracts, unpaid dues, severance negotiations, non-compete clauses and workplace grievance redressal.'
  }
];

const PracticeSection = () => {
  const [selected, setSelected] = useState(null);
  const dialogRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected && !dialog.open) dialog.showModal();
    else if (!selected && dialog.open) dialog.close();
  }, [selected]);

  const browse = () => {
    if (!selected) return;
    const target = selected.filterValue;
    setSelected(null);
    navigate('/find-lawyers', { state: { filterSpecialization: target } });
  };

  return (
    <section className="lr-section" id="services" aria-labelledby="practice-heading">
      <div className="lr-container">
        <SectionHeading
          index="01"
          kicker="Practice areas"
          title={<span id="practice-heading">Where our counsel is practised</span>}
          sub="Select a domain to see the scope of consultation before you commit to anything."
        />

        <div className="lr-index-list" data-reveal-group>
          {PRACTICE_AREAS.map((area, i) => (
            <button
              key={area.title}
              type="button"
              className="lr-index-row"
              onClick={() => setSelected(area)}
            >
              <span className="lr-index-num">{String(i + 1).padStart(2, '0')}</span>
              <span className="lr-index-title">{area.title}</span>
              <span className="lr-index-desc">{area.desc}</span>
              <span className="lr-index-arrow">
                <ArrowUpRight size={18} />
              </span>
            </button>
          ))}
        </div>
      </div>

      <dialog
        ref={dialogRef}
        className="lr-dialog"
        aria-labelledby="practice-dialog-title"
        onClose={() => setSelected(null)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setSelected(null);
        }}
      >
        {selected && (
          <div className="lr-dialog-body">
            <span className="lr-dialog-kicker">Practice area</span>
            <h3 id="practice-dialog-title">{selected.title}</h3>
            <p>{selected.details}</p>
            <div className="lr-dialog-actions">
              <button type="button" className="lr-btn is-outline" onClick={() => setSelected(null)}>
                Close
              </button>
              <button type="button" className="lr-btn is-solid" onClick={browse}>
                Find lawyers <ArrowUpRight size={15} />
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
};

export default PracticeSection;
