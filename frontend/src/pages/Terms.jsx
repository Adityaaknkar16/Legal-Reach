import React from 'react';
import { Link } from 'react-router-dom';
import EditorialLayout from '../components/landing/EditorialLayout';

const Terms = () => (
  <EditorialLayout title="Terms of Service">
    <section className="ep-hero" aria-labelledby="ep-terms-title">
      <div className="lp-container-narrow ep-hero-inner">
        <div className="ep-breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span>Terms of Service</span>
        </div>
        <h1 id="ep-terms-title" className="ep-hero-title">
          Terms of Service
        </h1>
        <p className="ep-hero-sub">
          Last updated December 2026 · Governing terms for citizens, advocates, and visitors using
          LegalReach.
        </p>
      </div>
    </section>

    <section className="ep-band">
      <div className="lp-container-narrow ep-doc-wrap">
        <h2>What LegalReach is</h2>
        <p>
          LegalReach is a directory and consultation platform. LegalReach connects you with lawyers;
          it does not provide legal advice itself. Any legal counsel relationship exists strictly
          between you and the independent advocate you consult.
        </p>

        <h2>Accounts</h2>
        <ul>
          <li>Provide accurate registration information and keep your login credentials private.</li>
          <li>Accounts are personal and must not be shared across multiple individuals.</li>
          <li>Advocates must hold an active Bar Council enrollment and keep credentials current.</li>
        </ul>

        <h2>Verification of advocates</h2>
        <p>
          Advocate onboarding applications are reviewed by administrators before appearing in the
          directory. Approval confirms review of provided documents; it is not an endorsement of any
          legal strategy or outcome.
        </p>

        <h2>Acceptable use</h2>
        <ul>
          <li>Do not upload unlawful content, malware, or material you lack permission to share.</li>
          <li>Do not impersonate another citizen, advocate, or platform officer.</li>
          <li>Do not attempt to bypass room authorization or intercept peer communications.</li>
        </ul>

        <h2>Consultations and fees</h2>
        <p>
          Consultation arrangements and fee terms are discussed directly between client and
          advocate. Read our <Link to="/privacy">Privacy Policy</Link> or contact{' '}
          <a href="mailto:support@legalreach.in">support@legalreach.in</a> with policy questions.
        </p>

        <div className="ep-hero-actions" style={{ marginTop: '32px' }}>
          <Link to="/contact" className="lp-btn-burgundy">
            Contact support
          </Link>
          <Link to="/" className="lp-btn-outline-dark">
            Back to home
          </Link>
        </div>
      </div>
    </section>
  </EditorialLayout>
);

export default Terms;
