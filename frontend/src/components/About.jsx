import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, Video, ArrowRight } from 'lucide-react';
import './About.css';

const About = () => {
  return (
    <section className="lr-about-section" id="about" aria-labelledby="about-heading">
      <div className="lr-about-container">
        <div className="lr-about-content">
          <span className="lr-about-kicker">Our Mission</span>
          <h1 id="about-heading" className="lr-about-title">
            Private, Direct Legal Access Built on Trust.
          </h1>
          <p className="lr-about-lead">
            LegalReach bridges the gap between individuals, businesses, and verified legal experts
            without opaque directories or unencrypted messaging tools.
          </p>
          <p className="lr-about-body">
            Whether you are navigating a corporate contract, property dispute, or family consultation,
            every advocate on LegalReach undergoes credential verification before connecting with
            clients over end-to-end encrypted chat and peer-to-peer WebRTC calls.
          </p>

          <div className="lr-about-metrics">
            <div className="lr-about-metric">
              <ShieldCheck size={18} color="#15803d" />
              <div>
                <strong>Bar Verified</strong>
                <span>Admin-reviewed advocate credentials</span>
              </div>
            </div>
            <div className="lr-about-metric">
              <Lock size={18} color="#15803d" />
              <div>
                <strong>E2EE Privacy</strong>
                <span>Client-encrypted consultation chat</span>
              </div>
            </div>
            <div className="lr-about-metric">
              <Video size={18} color="#15803d" />
              <div>
                <strong>P2P WebRTC</strong>
                <span>Direct browser audio & video calls</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '28px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <Link to="/find-lawyers" className="lr-about-btn-primary">
              Browse Verified Lawyers <ArrowRight size={15} />
            </Link>
            <Link to="/lawyer-register" className="lr-about-btn-secondary">
              Register as an Advocate
            </Link>
          </div>
        </div>

        <div className="lr-about-media">
          <img
            src="https://images.unsplash.com/photo-1589829085413-56de8ae18c73?ixlib=rb-4.0.3&auto=format&fit=crop&w=900&q=80"
            alt="Legal consultation workspace"
            loading="lazy"
            decoding="async"
          />
        </div>
      </div>
    </section>
  );
};

export default About;
