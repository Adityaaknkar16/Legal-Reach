import React from 'react';
import { Link } from 'react-router-dom';
import './LegalPages.css';

const Terms = () => (
  <main className="lr-doc">
    <div className="lr-doc-container">
      <span className="lr-doc-kicker">Legal</span>
      <h1>Terms of service</h1>
      <p className="lr-doc-meta">Last updated 9 December 2026</p>

      <p className="lr-doc-lede">
        These terms govern your use of LegalReach. By creating an account you accept them. Please
        read them alongside our <Link to="/privacy">privacy policy</Link>.
      </p>

      <h2>What LegalReach is</h2>
      <p>
        LegalReach is a directory and communication platform. It connects clients with independent
        advocates. It is not a law firm and does not provide legal advice itself. Every
        lawyer-client relationship is formed directly between you and the advocate.
      </p>

      <h2>Accounts</h2>
      <ul>
        <li>You must provide accurate information and keep your credentials secure.</li>
        <li>One account per person; accounts may not be shared or transferred.</li>
        <li>Advocates must hold a valid Bar Council enrolment and keep it current.</li>
      </ul>

      <h2>Verification of advocates</h2>
      <p>
        Advocate applications are reviewed before listing. Verification confirms the credentials
        submitted; it is not an endorsement of any particular matter or outcome.
      </p>

      <h2>Acceptable use</h2>
      <ul>
        <li>Do not upload unlawful content, malware or material you have no right to share.</li>
        <li>Do not impersonate another person or misrepresent your credentials.</li>
        <li>Do not attempt to intercept, decrypt or disrupt another user&apos;s consultation.</li>
      </ul>

      <h2>Consultations and payments</h2>
      <p>
        Fees for a consultation are agreed between client and advocate. Cancellation and
        rescheduling follow the advocate&apos;s stated policy.
      </p>

      <h2>Suspension and termination</h2>
      <p>
        We may suspend or remove an account that breaches these terms or undermines the security
        of other users. You may close your account at any time.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: <a href="mailto:support@legalreach.in">support@legalreach.in</a>.
      </p>

      <div className="lr-doc-actions">
        <Link to="/contact" className="lr-doc-btn is-solid">
          Contact us
        </Link>
        <Link to="/" className="lr-doc-btn">
          Back to home
        </Link>
      </div>
    </div>
  </main>
);

export default Terms;
