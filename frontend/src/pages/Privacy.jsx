import React from 'react';
import { Link } from 'react-router-dom';
import './LegalPages.css';

const Privacy = () => (
  <main className="lr-doc">
    <div className="lr-doc-container">
      <span className="lr-doc-kicker">Legal</span>
      <h1>Privacy policy</h1>
      <p className="lr-doc-meta">Last updated 9 December 2026</p>

      <p className="lr-doc-lede">
        LegalReach handles legal matters, so confidentiality is the starting point of the product,
        not a feature added afterwards. This page explains what we collect, how it is protected and
        what control you retain.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>Account details: name, email, phone number and role (client, advocate or admin).</li>
        <li>Advocate verification documents submitted during onboarding.</li>
        <li>Consultation records: appointment requests, status changes and call logs.</li>
        <li>Case documents and messages you choose to upload or send through the platform.</li>
      </ul>

      <h2>How messages and calls are protected</h2>
      <p>
        Chat messages are encrypted in your browser before they leave your device, so the server
        stores ciphertext rather than readable text. Live consultations run peer-to-peer over
        WebRTC, which means audio and video travel directly between participants instead of being
        recorded on our servers.
      </p>

      <h2>How we use data</h2>
      <ul>
        <li>To operate your account and connect you with the advocate you selected.</li>
        <li>To review advocate applications and keep the directory verified.</li>
        <li>To keep call and appointment history available to the parties involved.</li>
      </ul>

      <h2>Who can see your case</h2>
      <p>
        A consultation is visible only to the client, the advocate handling it, and platform
        administrators who review verification documents. We do not sell personal data.
      </p>

      <h2>Retention and deletion</h2>
      <p>
        You may delete documents from your case vault at any time. Closing your account removes
        your profile; records we must keep for regulatory reasons are retained only as long as
        required.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about this policy: <a href="mailto:support@legalreach.in">support@legalreach.in</a>.
        See also our <Link to="/terms">terms of service</Link>.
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

export default Privacy;
