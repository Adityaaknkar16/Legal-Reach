import React from 'react';
import { Check, Video, ShieldCheck } from 'lucide-react';
import { useReveal } from './useReveal';

const STEPS = [
  {
    num: 'Step 01',
    title: 'Describe your issue',
    desc: 'Pick the legal category and city you need help in so you only view relevant advocates.',
    snippet: (
      <div className="lp-snippet-box" aria-hidden="true">
        <div style={{ fontWeight: 600, marginBottom: '6px' }}>Search directory</div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <span className="lp-preview-pill">Property Law</span>
          <span className="lp-preview-pill">Pune</span>
        </div>
      </div>
    )
  },
  {
    num: 'Step 02',
    title: 'Choose a lawyer',
    desc: 'Compare experience, location, and Bar Council registration credentials on public advocate profiles.',
    snippet: (
      <div className="lp-snippet-box" aria-hidden="true">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
          <strong>Adv. Vikram Nair</strong>
          <ShieldCheck size={14} />
        </div>
        <div style={{ color: 'var(--lp-muted)' }}>MAH/4821/2014 · 11 yrs · Civil</div>
      </div>
    )
  },
  {
    num: 'Step 03',
    title: 'Consult by chat or video',
    desc: 'Book a slot, send supporting files ahead of time, and join a live voice or video session.',
    snippet: (
      <div className="lp-snippet-box" aria-hidden="true">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
            <Video size={14} /> Video slot confirmed
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--lp-green-ink)' }}>
            <Check size={13} /> 10:00 AM
          </span>
        </div>
      </div>
    )
  }
];

const HowItWorks = () => {
  const { ref, revealClass } = useReveal();

  return (
    <section id="how-it-works" className="lp-section lp-section--soft" aria-labelledby="lp-how-title">
      <div ref={ref} className={`lp-container ${revealClass}`}>
        <div className="lp-section-head">
          <span className="lp-kicker">How it works</span>
          <h2 id="lp-how-title" className="lp-section-title">
            Three direct steps from search to consultation
          </h2>
          <p className="lp-section-sub">
            Review advocate credentials first, then request an online meeting slot.
          </p>
        </div>

        <div className="lp-steps-grid">
          {STEPS.map((step) => (
            <article key={step.num} className="lp-step-card">
              <span className="lp-step-num">{step.num}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
              {step.snippet}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
