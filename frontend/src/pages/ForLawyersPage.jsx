import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import EditorialLayout from '../components/landing/EditorialLayout';

const ADVOCATE_BENEFITS = [
  {
    title: 'Verified Bar Council profile',
    body: 'Display your Bar Council registration number, State Bar Council, enrollment year, specialization, office address, and bio after Admin review.'
  },
  {
    title: 'Structured request & calendar triage',
    body: 'Accept or decline incoming client connection requests with 5-second Undo protection, and confirm or cancel booked video, voice, or in-person slots.'
  },
  {
    title: 'Private virtual chambers',
    body: 'Conduct peer-to-peer WebRTC voice and video hearings inside the browser and manage shared client PDFs in the Case Documents Vault.'
  }
];

const ONBOARDING_REQUIREMENTS = [
  'Full name, email address, city, experience, and practice specialization',
  'Bar Council registration number, State Bar Council, and enrollment year',
  'Sanad (Bar Council ID Card) uploaded as JPG, PNG, or PDF (max 5 MB)',
  'Certificate of Practice (COP) uploaded as JPG, PNG, or PDF (max 5 MB)',
  'Government ID (Aadhaar or PAN / Passport) for administrator KYC inspection'
];

const APPROVAL_STAGES = [
  {
    num: '01',
    title: 'Application submitted',
    body: 'Your profile and documents are uploaded securely and placed in the administrator verification queue.',
    meta: '/lawyer-register'
  },
  {
    num: '02',
    title: 'Document inspection',
    body: 'An administrator inspects your Sanad, Certificate of Practice, and identity numbers through the verification console.',
    meta: 'Admin KYC review'
  },
  {
    num: '03',
    title: 'Account activated',
    body: 'Once approved, you receive an email notification and your profile appears in the public LegalReach directory.',
    meta: 'Email confirmation'
  },
  {
    num: '04',
    title: 'Manage consultations',
    body: 'Sign in to review requests, confirm booked time slots, and consult clients over encrypted chat and live WebRTC calls.',
    meta: '/lawyer-dashboard'
  }
];

const ForLawyersPage = () => {
  return (
    <EditorialLayout title="For Lawyers">
      <section className="ep-hero is-dark" aria-labelledby="ep-lawyers-hero-title">
        <img src="/images/hero-justice-bw.jpg" alt="" aria-hidden="true" className="ep-hero-bg" />
        <div className="lp-container-narrow ep-hero-inner">
          <div className="ep-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>For Lawyers</span>
          </div>
          <h1 id="ep-lawyers-hero-title" className="ep-hero-title">
            Conduct online consultations with Bar-verified visibility
          </h1>
          <p className="ep-hero-sub">
            Present your credentials, control appointment requests from one dashboard, and meet
            clients over encrypted chat and WebRTC video without sharing personal phone numbers.
          </p>
          <div className="ep-hero-actions">
            <Link to="/lawyer-register" className="lp-btn-burgundy">
              <span>Join as a lawyer</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/login" className="ep-btn-outline-light">
              Sign in to Advocate Dashboard
            </Link>
          </div>
        </div>
      </section>

      <section className="ep-band" aria-labelledby="ep-adv-features">
        <div className="lp-container-narrow">
          <div className="lp-section-head">
            <span className="lp-kicker">Practice tools</span>
            <h2 id="ep-adv-features" className="lp-section-title">
              Built for independent advocates and chambers
            </h2>
          </div>

          <div className="ep-steps-grid" style={{ gridTemplateColumns: undefined }}>
            {APPROVAL_STAGES.map((stage) => (
              <article key={stage.num} className="ep-step-card">
                <span className="ep-step-num">{stage.num}</span>
                <h3>{stage.title}</h3>
                <p>{stage.body}</p>
                <span className="ep-step-meta">{stage.meta}</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ep-band is-stone" aria-labelledby="ep-kyc-req">
        <div className="lp-container-narrow ep-split">
          <div>
            <span className="lp-kicker">Onboarding requirements</span>
            <h2 id="ep-kyc-req" className="lp-section-title">
              What you prepare before applying
            </h2>
            <p className="lp-section-sub" style={{ marginBottom: '20px' }}>
              Keep digital copies of your Bar Council credentials and government ID ready so
              verification can be completed without delay.
            </p>
            <div className="lp-lawyer-grid" style={{ gridTemplateColumns: '1fr', margin: 0 }}>
              {ADVOCATE_BENEFITS.map((b) => (
                <article
                  key={b.title}
                  className="ep-checklist-box"
                  style={{ background: '#ffffff' }}
                >
                  <h3>{b.title}</h3>
                  <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--lp-muted)' }}>{b.body}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="ep-checklist-box" style={{ background: '#ffffff' }}>
            <h3>Required fields &amp; verification files</h3>
            <ul className="ep-check-list" style={{ marginBottom: '22px' }}>
              {ONBOARDING_REQUIREMENTS.map((req) => (
                <li key={req}>
                  <Check size={16} aria-hidden="true" style={{ color: 'var(--lp-burgundy)', flexShrink: 0, marginTop: '3px' }} />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
            <Link to="/lawyer-register" className="lp-btn-burgundy">
              <span>Start advocate registration</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </EditorialLayout>
  );
};

export default ForLawyersPage;
