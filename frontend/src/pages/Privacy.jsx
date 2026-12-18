import React from 'react';
import { Link } from 'react-router-dom';
import EditorialLayout from '../components/landing/EditorialLayout';

const Privacy = () => (
  <EditorialLayout title="Privacy Policy">
    <section className="ep-hero" aria-labelledby="ep-privacy-title">
      <div className="lp-container-narrow ep-hero-inner">
        <div className="ep-breadcrumb">
          <Link to="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span>Privacy Policy</span>
        </div>
        <h1 id="ep-privacy-title" className="ep-hero-title">
          Privacy Policy
        </h1>
        <p className="ep-hero-sub">
          Last updated December 2026 · What LegalReach collects, how consultations are protected,
          and what controls you retain.
        </p>
      </div>
    </section>

    <section className="ep-band">
      <div className="lp-container-narrow ep-doc-wrap">
        <h2>What we collect</h2>
        <ul>
          <li>Account details: name, email, phone number and role (client, advocate or admin).</li>
          <li>Advocate verification documents provided during onboarding (Sanad, COP, and government ID).</li>
          <li>Consultation records: appointment requests, status updates and call logs.</li>
          <li>Case documents and encrypted messages sent through consultation threads or your vault.</li>
        </ul>

        <h2>How messages and calls are protected</h2>
        <p>
          Chat messages and uploaded chat attachments encrypt in your browser with ECDH P-256 and
          AES-256-GCM before leaving your device. Live voice and video consultations run peer-to-peer
          over WebRTC rather than being recorded on our servers.
        </p>

        <h2>How we use data</h2>
        <ul>
          <li>To operate your account and connect you with the Bar-verified advocate you selected.</li>
          <li>To review advocate applications and keep directory listings verified.</li>
          <li>To make appointment schedules and call logs available to participants.</li>
        </ul>

        <h2>Who can see your case</h2>
        <p>
          Consultations are visible only to the participating client and advocate, while platform
          administrators review advocate verification documents during onboarding. We do not sell
          personal data.
        </p>

        <h2>Retention and deletion</h2>
        <p>
          You may remove documents from your Case Documents Vault at any time or request support
          assistance at <a href="mailto:support@legalreach.in">support@legalreach.in</a>. See also
          our <Link to="/terms">Terms of Service</Link> and <Link to="/trust">Trust &amp; Privacy Controls</Link>.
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

export default Privacy;
