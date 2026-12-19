import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  FileText,
  FolderLock,
  Lock,
  MessageSquare,
  Mic,
  PhoneCall,
  Scale,
  ShieldCheck,
  Video
} from 'lucide-react';
import HeroSection from '../components/home/HeroSection';
import PracticeSection from '../components/home/PracticeSection';
import VerifiedLawyersSection from '../components/home/VerifiedLawyersSection';
import SectionHeading from '../components/home/SectionHeading';
import { useLandingScrollAnimations } from '../utils/scrollAnimations';
import './Home.css';

const TRUST_STRIP = [
  {
    title: 'End-to-End Encrypted',
    desc: 'Audio & video consultations protected on the client side'
  },
  {
    title: 'Verified Profiles',
    desc: 'Admin-reviewed lawyers across core Indian practice areas'
  },
  {
    title: 'AI Constitutional Context',
    desc: 'RAG-powered assistant grounded in the Constitution of India'
  },
  {
    title: 'All-in-One Vault',
    desc: 'Documents, chat, calls, and schedules under one roof'
  }
];

const CHAT_BULLETS = [
  'Send PDFs, legal notices, and evidence directly in the thread',
  "Record and share quick voice updates when typing isn't enough",
  'Launch 1-on-1 encrypted calls with full call history logging'
];

const USE_CASES = [
  {
    num: '01',
    role: 'Use Case 1 · Tenant & Property',
    quote:
      'Drafted my questions with the AI assistant, uploaded the rental agreement to the vault, and resolved a deposit dispute over a single encrypted call.'
  },
  {
    num: '02',
    role: 'Use Case 2 · Startup Founder',
    quote:
      'Found a contract specialist in minutes, shared our NDA draft in chat, and exported the review call straight to my calendar.'
  },
  {
    num: '03',
    role: 'Use Case 3 · Independent Advocate',
    quote:
      'Having client requests, call logs, and case PDFs in one workspace saves me hours of admin every week.'
  }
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

      <section className="lr-section lr-section--pillars" aria-label="Platform standards">
        <div className="lr-container">
          <div className="lr-pillar-row" data-reveal-group>
            {TRUST_STRIP.map((pillar, i) => (
              <article key={pillar.title} className="lr-pillar">
                <span className="lr-pillar-num">0{i + 1}</span>
                <h3>{pillar.title}</h3>
                <p>{pillar.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lr-section lr-spotlight-band" aria-labelledby="spotlight-chat-heading">
        <div className="lr-container lr-spotlight-grid">
          <div className="lr-spotlight-copy" data-reveal>
            <span className="lr-sec-kicker lr-kicker-crimson">
              Feature Spotlight 01 · Real-Time Chat &amp; Voice
            </span>
            <h2 id="spotlight-chat-heading" className="lr-spotlight-title">
              Every conversation, documented and private.
            </h2>
            <p className="lr-spotlight-body">
              Move past scattered phone calls and lost email threads. Legal-Reach gives clients and
              lawyers a dedicated messaging workspace with typing indicators, voice notes, file
              attachments, and instant transitions to encrypted audio or video calls.
            </p>
            <ul className="lr-spotlight-list">
              {CHAT_BULLETS.map((bullet) => (
                <li key={bullet}>
                  <Check size={16} aria-hidden="true" className="lr-check-crimson" />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
            <div className="lr-spotlight-actions">
              <Link to="/chat" className="lr-btn is-solid">
                Open Messages <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>

          <aside className="lr-steel-panel" aria-label="Consultation messaging highlights">
            <div className="lr-steel-panel-head">
              <span className="lr-steel-badge">
                <Lock size={13} aria-hidden="true" /> Consultation Thread
              </span>
              <span className="lr-steel-status">Client-Side Encrypted</span>
            </div>
            <div className="lr-steel-cards">
              <div className="lr-steel-item">
                <MessageSquare size={17} aria-hidden="true" className="lr-steel-icon" />
                <div>
                  <strong>Live thread &amp; attachments</strong>
                  <span>Share notices, PDFs, and case images cleanly inline</span>
                </div>
              </div>
              <div className="lr-steel-item">
                <Mic size={17} aria-hidden="true" className="lr-steel-icon" />
                <div>
                  <strong>Voice note updates</strong>
                  <span>Record clear spoken summaries right in the composer</span>
                </div>
              </div>
              <div className="lr-steel-item">
                <PhoneCall size={17} aria-hidden="true" className="lr-steel-icon" />
                <div>
                  <strong>Instant call transition</strong>
                  <span>Escalate from chat to voice or video with call logs</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <section
        className="lr-section lr-spotlight-band is-charcoal-steel"
        aria-labelledby="spotlight-ai-heading"
      >
        <div className="lr-container lr-spotlight-grid">
          <aside className="lr-steel-panel is-dark" aria-label="AI Constitutional Context highlights">
            <div className="lr-steel-panel-head">
              <span className="lr-steel-badge is-crimson">
                <BookOpen size={13} aria-hidden="true" /> Constitution of India
              </span>
              <span className="lr-steel-status">Grounded Reference</span>
            </div>
            <div className="lr-steel-prompts">
              <div className="lr-steel-prompt-row">
                <Scale size={15} aria-hidden="true" />
                <span>Article 21 · Protection of Life &amp; Personal Liberty</span>
              </div>
              <div className="lr-steel-prompt-row">
                <Scale size={15} aria-hidden="true" />
                <span>Article 32 · Right to Constitutional Remedies</span>
              </div>
              <div className="lr-steel-prompt-row">
                <Scale size={15} aria-hidden="true" />
                <span>Articles 36–51 · Directive Principles of State Policy</span>
              </div>
            </div>
          </aside>

          <div className="lr-spotlight-copy" data-reveal>
            <span className="lr-sec-kicker lr-kicker-steel">
              Feature Spotlight 02 · AI Legal Assistant
            </span>
            <h2 id="spotlight-ai-heading" className="lr-spotlight-title">
              Walk into your consultation prepared.
            </h2>
            <p className="lr-spotlight-body">
              Not sure which right applies to your situation or what questions to ask? Ask the
              Legal-Reach Assistant first. Built with retrieval-augmented generation over the
              Constitution of India, it surfaces relevant articles and plain-language context in
              seconds.
            </p>
            <div className="lr-spotlight-actions">
              <Link to="/assistant" className="lr-btn is-solid">
                Try the Legal Assistant <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="lr-section lr-spotlight-band" aria-labelledby="spotlight-vault-heading">
        <div className="lr-container lr-spotlight-grid">
          <div className="lr-spotlight-copy" data-reveal>
            <span className="lr-sec-kicker lr-kicker-crimson">
              Feature Spotlight 03 · Case Documents Vault
            </span>
            <h2 id="spotlight-vault-heading" className="lr-spotlight-title">
              Stop digging through attachments before a hearing.
            </h2>
            <p className="lr-spotlight-body">
              Keep agreements, court notices, ID proofs, and drafts neatly stored inside your Case
              Documents Vault. Upload once and share securely with your counsel whenever your case
              moves forward.
            </p>
            <div className="lr-spotlight-actions">
              <Link to="/user-dashboard" className="lr-btn is-outline">
                Open Case Vault <ArrowUpRight size={15} />
              </Link>
            </div>
          </div>

          <aside className="lr-steel-panel" aria-label="Case Documents Vault organization">
            <div className="lr-steel-panel-head">
              <span className="lr-steel-badge">
                <FolderLock size={13} aria-hidden="true" /> Case Documents Vault
              </span>
              <span className="lr-steel-status">Structured Repository</span>
            </div>
            <div className="lr-steel-cards">
              <div className="lr-steel-item">
                <FileText size={17} aria-hidden="true" className="lr-steel-icon" />
                <div>
                  <strong>Notices, petitions &amp; contracts</strong>
                  <span>Categorize every PDF and image file before a hearing</span>
                </div>
              </div>
              <div className="lr-steel-item">
                <ShieldCheck size={17} aria-hidden="true" className="lr-steel-icon" />
                <div>
                  <strong>Direct counsel sharing</strong>
                  <span>Grant access to connected advocates as your matter progresses</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <PracticeSection />

      <VerifiedLawyersSection />

      <section className="lr-section lr-split-roles-band" aria-labelledby="split-roles-heading">
        <div className="lr-container">
          <SectionHeading
            index="03"
            kicker="For Clients & Advocates"
            title={<span id="split-roles-heading">Two workspaces, one standard of clarity</span>}
            sub="Dedicated workflows whether you are seeking counsel or managing a legal practice."
          />

          <div className="lr-role-split-grid">
            <article className="lr-role-card is-steel-light">
              <span className="lr-role-tag">For Clients</span>
              <h3>Need legal clarity?</h3>
              <p>
                Search verified specialists, prepare with the AI assistant, and book a private
                consultation without chasing callbacks.
              </p>
              <Link to="/find-lawyers" className="lr-btn is-solid">
                Find a Lawyer <ArrowUpRight size={15} />
              </Link>
            </article>

            <article className="lr-role-card is-charcoal">
              <span className="lr-role-tag is-crimson">For Lawyers</span>
              <h3>Growing your practice?</h3>
              <p>
                Receive structured inquiries, manage appointments, run encrypted calls, and keep
                client files organized in one dashboard.
              </p>
              <Link to="/lawyer-register" className="lr-btn is-light-on-dark">
                Join as a Lawyer <ArrowUpRight size={15} />
              </Link>
            </article>
          </div>
        </div>
      </section>

      <section className="lr-section lr-usecases-band" aria-labelledby="use-cases-heading">
        <div className="lr-container">
          <SectionHeading
            index="04"
            kicker="Illustrative Use Cases"
            title={<span id="use-cases-heading">How a typical Legal-Reach consultation flows</span>}
            sub="Example scenarios showing how the directory, AI assistant, vault, and call room work together."
          />

          <div className="lr-usecase-grid">
            {USE_CASES.map((item) => (
              <article key={item.num} className="lr-usecase-card">
                <div className="lr-usecase-top">
                  <span className="lr-usecase-num">{item.num}</span>
                  <span className="lr-usecase-role">{item.role}</span>
                </div>
                <blockquote>&ldquo;{item.quote}&rdquo;</blockquote>
                <div className="lr-usecase-icons" aria-hidden="true">
                  <Video size={13} />
                  <span>Encrypted Workflow Example</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="lr-pin" data-pinned aria-labelledby="how-heading">
        <div className="lr-container lr-pin-grid">
          <div className="lr-pin-aside">
            <SectionHeading
              index="05"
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
