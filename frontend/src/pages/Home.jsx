import React from 'react';
import {
  Lock,
  Video,
  ShieldCheck,
  FileCheck2
} from 'lucide-react';
import HeroSection from '../components/home/HeroSection';
import PracticeSection from '../components/home/PracticeSection';
import VerifiedLawyersSection from '../components/home/VerifiedLawyersSection';
import './Home.css';

const PLATFORM_PILLARS = [
  {
    Icon: Lock,
    title: 'Client-Side E2EE Chat',
    desc: 'Messages and consultation notes stay encrypted end-to-end with instant read receipts and typing indicators.'
  },
  {
    Icon: Video,
    title: 'WebRTC Audio & Video',
    desc: 'Consult live peer-to-peer with camera/mic controls, incoming call alerts, and saved call logs.'
  },
  {
    Icon: ShieldCheck,
    title: 'Bar Council Verified',
    desc: 'Every advocate profile undergoes license and document review before accepting client requests.'
  },
  {
    Icon: FileCheck2,
    title: 'Case Document Vault',
    desc: 'Share contracts, case PDFs, images, and voice memos securely in one organized consultation space.'
  }
];

const WORKFLOW_STEPS = [
  {
    num: '01',
    title: 'Search & Filter Advocates',
    desc: 'Browse Bar-verified specialists by practice domain, experience, and city before making any commitment.'
  },
  {
    num: '02',
    title: 'Connect & Schedule Slots',
    desc: 'Send a direct consultation request or book an appointment slot that fits both calendars.'
  },
  {
    num: '03',
    title: 'Consult via Chat or WebRTC',
    desc: 'Exchange encrypted case documents and start live HD voice or video consultations in your browser.'
  }
];

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const Home = () => {
  const user = getStoredUser();
  const token = localStorage.getItem('token');

  return (
    <main className="lr-home-page">
      <HeroSection user={user} token={token} />

      <section className="lr-pillars-section" aria-label="Platform security and features">
        <div className="lr-home-container">
          <div className="lr-pillars-grid">
            {PLATFORM_PILLARS.map((pillar) => {
              const Icon = pillar.Icon;
              return (
                <article key={pillar.title} className="lr-pillar-card">
                  <div className="lr-pillar-icon">
                    <Icon size={20} />
                  </div>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.desc}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <PracticeSection />

      <VerifiedLawyersSection />

      <section className="lr-section" aria-labelledby="how-it-works-heading">
        <div className="lr-home-container">
          <div className="lr-section-header">
            <div>
              <span className="lr-section-kicker">How It Works</span>
              <h2 id="how-it-works-heading" className="lr-section-title">
                From Legal Question to Live Consultation
              </h2>
              <p className="lr-section-sub">
                Three structured steps designed for confidentiality and clarity.
              </p>
            </div>
          </div>

          <div className="lr-steps-grid">
            {WORKFLOW_STEPS.map((step) => (
              <div key={step.num} className="lr-step-card">
                <span className="lr-step-num">{step.num}</span>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
};

export default Home;
