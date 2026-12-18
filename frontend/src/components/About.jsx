import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Lock, ShieldCheck, Video } from 'lucide-react';
import EditorialLayout from './landing/EditorialLayout';

const PILLARS = [
  {
    icon: ShieldCheck,
    title: 'Bar Verified',
    desc: 'Admin-reviewed advocate credentials, Bar Council enrollment, and Practice Certificates before directory listing.'
  },
  {
    icon: Lock,
    title: 'E2EE Privacy',
    desc: 'Client-side ECDH P-256 and AES-256-GCM encryption for consultation messages, attachments, and voice notes.'
  },
  {
    icon: Video,
    title: 'P2P WebRTC',
    desc: 'Direct browser audio and video consultations with signaling key verification and session controls.'
  }
];

const About = () => {
  return (
    <EditorialLayout title="About LegalReach">
      <section className="ep-hero" aria-labelledby="about-heading">
        <img src="/images/hero-justice-bw.jpg" alt="" aria-hidden="true" className="ep-hero-bg" />
        <div className="lp-container-narrow ep-hero-inner">
          <div className="ep-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>About</span>
          </div>
          <h1 id="about-heading" className="ep-hero-title">
            Private, Direct Legal Access Built on Trust
          </h1>
          <p className="ep-hero-sub">
            LegalReach connects citizens, founders, and families with Bar-verified advocates without
            unverified listings or unencrypted messaging tools.
          </p>
          <div className="ep-hero-actions">
            <Link to="/find-lawyers" className="lp-btn-burgundy">
              <span>Browse Verified Lawyers</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link to="/lawyer-register" className="lp-btn-outline-dark">
              Register as an Advocate
            </Link>
          </div>
        </div>
      </section>

      <section className="ep-band" aria-labelledby="about-story-heading">
        <div className="lp-container-narrow ep-split">
          <div>
            <div className="lp-dropcap-heading">
              <span className="lp-dropcap-big" aria-hidden="true">O</span>
              <h2 id="about-story-heading" className="lp-intro-title">
                ur Mission
                <span>Clear credentials, structured scheduling, and confidential rooms</span>
              </h2>
            </div>

            <p style={{ fontSize: '14.5px', color: 'var(--lp-muted)', lineHeight: 1.7 }}>
              Whether you are reviewing a commercial contract, preparing a property notice, or
              discussing a family law matter, LegalReach ensures every advocate profile undergoes
              administrator document inspection before opening for consultation requests.
            </p>
            <p style={{ fontSize: '14.5px', color: 'var(--lp-muted)', lineHeight: 1.7 }}>
              Once connected, clients and advocates share documents and speak live in one organized
              workspace across desktop and mobile browsers.
            </p>
            <div className="ep-hero-actions" style={{ marginTop: '20px' }}>
              <Link to="/how-it-works" className="lp-btn-burgundy">
                See How It Works
              </Link>
              <Link to="/trust" className="lp-btn-outline-dark">
                View Privacy Controls
              </Link>
            </div>
          </div>

          <div className="ep-photo-frame">
            <img
              src="/images/hero-justice-bw.jpg"
              alt="Legal consultation chambers"
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </section>

      <section className="ep-band is-stone" aria-labelledby="about-pillars-heading">
        <div className="lp-container-narrow">
          <div className="lp-section-head">
            <span className="lp-kicker">Core foundation</span>
            <h2 id="about-pillars-heading" className="lp-section-title">
              Built around three practical standards
            </h2>
          </div>

          <div className="lp-trust-grid">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="lp-trust-item">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: 'var(--lp-burgundy)' }}>
                    <Icon size={18} aria-hidden="true" />
                    <h3 style={{ margin: 0, fontSize: '19px', color: 'var(--lp-ink)' }}>{item.title}</h3>
                  </div>
                  <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--lp-muted)' }}>{item.desc}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </EditorialLayout>
  );
};

export default About;
