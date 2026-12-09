import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import HeroSection from '../components/home/HeroSection';
import PracticeSection from '../components/home/PracticeSection';
import VerifiedLawyersSection from '../components/home/VerifiedLawyersSection';
import SectionHeading from '../components/home/SectionHeading';
import { useLandingScrollAnimations } from '../utils/scrollAnimations';
import './Home.css';

const PILLARS = [
  { title: 'End-to-end chat', desc: 'Messages and consultation notes are encrypted client-side, with read receipts.' },
  { title: 'Live video', desc: 'Peer-to-peer HD audio and video with in-call controls and saved logs.' },
  { title: 'Bar-verified', desc: 'Every advocate passes license and document review before taking clients.' },
  { title: 'Case vault', desc: 'Contracts, case PDFs, images and voice memos in one consultation space.' }
];

const WORKFLOW_STEPS = [
  {
    num: 'I',
    title: 'Search & filter advocates',
    desc: 'Browse Bar-verified specialists by practice domain, experience and city before making any commitment.'
  },
  {
    num: 'II',
    title: 'Connect & schedule',
    desc: 'Send a direct consultation request, or book an appointment slot that fits both calendars.'
  },
  {
    num: 'III',
    title: 'Consult in private',
    desc: 'Exchange encrypted case documents, then start a live voice or video consultation in-browser.'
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
  const rootRef = useRef(null);
  const user = getStoredUser();
  useLandingScrollAnimations(rootRef);

  return (
    <main className="lr-home" ref={rootRef}>
      <div className="lr-progress" aria-hidden="true">
        <span data-scroll-progress />
      </div>

      <HeroSection user={user} />

      <section className="lr-section lr-section--pillars" aria-label="Platform security">
        <div className="lr-container">
          <div className="lr-pillar-row" data-reveal-group>
            {PILLARS.map((pillar, i) => (
              <article key={pillar.title} className="lr-pillar">
                <span className="lr-pillar-num">0{i + 1}</span>
                <h3>{pillar.title}</h3>
                <p>{pillar.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <PracticeSection />

      <VerifiedLawyersSection />

      <section className="lr-pin" data-pinned aria-labelledby="how-heading">
        <div className="lr-container lr-pin-grid">
          <div className="lr-pin-aside">
            <SectionHeading
              index="03"
              kicker="How it works"
              title={<span id="how-heading">From question to consultation</span>}
              sub="Three steps, designed for confidentiality and clarity."
            />
            <span className="lr-pin-rule" aria-hidden="true">
              <span data-pin-rule-fill />
            </span>
          </div>

          <ol className="lr-pin-steps">
            {WORKFLOW_STEPS.map((step) => (
              <li key={step.num} className="lr-pin-step" data-pin-step>
                <span className="lr-pin-num">{step.num}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="lr-cta">
        <div className="lr-container lr-cta-inner" data-reveal>
          <div>
            <h2>Speak to counsel, not a call centre.</h2>
            <p>Create an account in a minute, or apply to join the directory as an advocate.</p>
          </div>
          <div className="lr-cta-actions">
            <Link to="/signup" className="lr-btn is-solid">
              Get started <ArrowUpRight size={16} />
            </Link>
            <Link to="/lawyer-register" className="lr-btn is-outline">
              Join as advocate
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
};

export default Home;
