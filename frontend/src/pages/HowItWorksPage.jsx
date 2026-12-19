import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import EditorialLayout from '../components/landing/EditorialLayout';

const STEPS = [
  {
    num: '01',
    title: 'Find verified advocates',
    body: 'Filter the directory by legal specialization, city, name, or years of practice. Profiles appear only after document verification.',
    meta: 'Step 1 · Search Directory'
  },
  {
    num: '02',
    title: 'Review credentials',
    body: 'Inspect the advocate’s State Bar Council, Bar Council registration details, enrollment year, practice bio, and chamber address before reaching out.',
    meta: 'Step 2 · Advocate Profile'
  },
  {
    num: '03',
    title: 'Connect or book a slot',
    body: 'Send a connection request or pick a consultation date and mode (video, voice, or in-person). Booked slots lock automatically to prevent double booking.',
    meta: 'Step 3 · Calendar Invite Included'
  },
  {
    num: '04',
    title: 'Consult in private',
    body: 'Discuss your matter inside a private consultation thread, share documents or photos up to 10 MB, and start voice or video calls directly in your browser.',
    meta: 'Step 4 · Private Chat & Video'
  }
];

const CLIENT_WORKFLOW = [
  'Create an account confirmed by a one-time email verification code',
  'Search advocates easily by specialization, city, name, and experience',
  'Download a calendar reminder immediately after booking your slot',
  'Keep contracts, notices, and ID proofs organized in your Case Documents space'
];

const LAWYER_WORKFLOW = [
  'Apply with Bar Council registration, ID details, and Sanad or Certificate of Practice',
  'Receive an email confirmation once your credentials are verified',
  'Accept, decline, or manage client consultation requests from one clear queue',
  'Host private browser voice or video consultations without sharing personal phone numbers'
];

const HowItWorksPage = () => {
  return (
    <EditorialLayout title="How It Works">
      <section className="ep-hero" aria-labelledby="ep-how-heading">
        <img src="/images/hero-justice-bw.jpg" alt="" aria-hidden="true" className="ep-hero-bg" />
        <div className="lp-container-narrow ep-hero-inner">
          <div className="ep-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>How It Works</span>
          </div>
          <h1 id="ep-how-heading" className="ep-hero-title">
            From legal search to private consultation in four clear steps
          </h1>
          <p className="ep-hero-sub">
            Review Bar Council credentials upfront, choose your consultation format, and speak over
            encrypted chat or browser video.
          </p>
          <div className="ep-hero-actions">
            <Link to="/find-lawyers" className="lp-btn-burgundy">
              <span>Find a lawyer</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/lawyer-register" className="lp-btn-outline-dark">
              Join as an advocate
            </Link>
          </div>
        </div>
      </section>

      <section className="ep-band" aria-labelledby="ep-steps-heading">
        <div className="lp-container-narrow">
          <div className="lp-dropcap-heading">
            <span className="lp-dropcap-big" aria-hidden="true">H</span>
            <h2 id="ep-steps-heading" className="lp-intro-title">
              ow LegalReach Works
              <span>Structured intake, transparent verification, and direct chambers</span>
            </h2>
          </div>

          <div className="ep-steps-grid">
            {STEPS.map((step) => (
              <article key={step.num} className="ep-step-card">
                <span className="ep-step-num">{step.num}</span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <span className="ep-step-meta">{step.meta}</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ep-band is-stone" aria-labelledby="ep-tracks-heading">
        <div className="lp-container-narrow">
          <div className="lp-section-head">
            <span className="lp-kicker">Two workspaces</span>
            <h2 id="ep-tracks-heading" className="lp-section-title">
              Separate workflows for citizens and advocates
            </h2>
          </div>

          <div className="ep-split">
            <div className="ep-checklist-box" style={{ background: '#ffffff' }}>
              <h3>For citizens seeking counsel</h3>
              <ul className="ep-check-list">
                {CLIENT_WORKFLOW.map((item) => (
                  <li key={item}>
                    <Check size={16} aria-hidden="true" style={{ color: 'var(--lp-burgundy)', flexShrink: 0, marginTop: '3px' }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ep-checklist-box" style={{ background: '#ffffff' }}>
              <h3>For Bar-verified advocates</h3>
              <ul className="ep-check-list">
                {LAWYER_WORKFLOW.map((item) => (
                  <li key={item}>
                    <Check size={16} aria-hidden="true" style={{ color: 'var(--lp-burgundy)', flexShrink: 0, marginTop: '3px' }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="ep-band is-charcoal" aria-labelledby="ep-how-cta">
        <div className="lp-container-narrow" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
          <div>
            <span className="lp-kicker" style={{ color: '#e4a3a4' }}>Start now</span>
            <h2 id="ep-how-cta" className="lp-section-title" style={{ color: '#ffffff' }}>
              Open the directory or inspect security details
            </h2>
          </div>
          <div className="ep-hero-actions">
            <Link to="/find-lawyers" className="lp-btn-burgundy">
              Browse directory
            </Link>
            <Link to="/trust" className="ep-btn-outline-light">
              Read how privacy works
            </Link>
          </div>
        </div>
      </section>
    </EditorialLayout>
  );
};

export default HowItWorksPage;
