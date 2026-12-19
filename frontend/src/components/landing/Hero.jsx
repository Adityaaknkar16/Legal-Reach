import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const HIGHLIGHTS = [
  {
    num: '01',
    title: 'Family & Civil Law',
    desc: 'If you have questions about family settlements, custody, or civil disputes, connect with a verified specialist and schedule an online consultation.',
    to: '/find-lawyers?specialization=Family%20Law',
    cta: 'Browse family advocates',
    img: '/images/contact-scales-bw.jpg'
  },
  {
    num: '02',
    title: 'Criminal Defense',
    desc: 'Confidential guidance on bail applications, FIR matters, and criminal defense directly from Bar Council verified advocates.',
    to: '/find-lawyers?specialization=Criminal%20Defense',
    cta: 'Browse defense counsel',
    img: '/images/hero-justice-bw.jpg'
  },
  {
    num: '03',
    title: 'Corporate & Contracts',
    desc: 'Review commercial agreements, shareholder terms, and compliance filings with corporate counsel in your city or online.',
    to: '/find-lawyers?specialization=Corporate%20Law',
    cta: 'Browse corporate counsel',
    img: '/images/card-columns.jpg'
  },
  {
    num: '04',
    title: 'Private Consultations',
    desc: 'Share supporting documents up to 10 MB in confidence and meet face-to-face with your advocate right in your browser.',
    to: '/chat',
    cta: 'Open messages',
    img: '/images/contact-scales-bw.jpg'
  }
];

const Hero = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = HIGHLIGHTS[activeIdx];

  return (
    <section className="lp-hero-band" aria-labelledby="lp-hero-title">
      <img
        src="/images/hero-justice-bw.jpg"
        alt=""
        aria-hidden="true"
        className="lp-hero-bg-photo"
      />
      <div className="lp-hero-light-scrim" aria-hidden="true" />

      <div className="lp-container lp-hero-stage">
        <div className="lp-hero-copy-col">
          <h1 id="lp-hero-title" className="lp-hero-serif-title">
            Your Legal Counsel
            <br />
            Online Across India
          </h1>

          <p className="lp-hero-subtitle">
            Experienced Bar-verified advocates for family, civil, corporate &amp; criminal matters.
          </p>

          <div className="lp-hero-actions">
            <Link to="/find-lawyers" className="btn fx-97 is-solid">
              <span className="btn-label">Find a lawyer</span>
            </Link>
            <Link to="/lawyer-register" className="btn fx-97 is-ink">
              <span className="btn-label">Join as advocate</span>
            </Link>
          </div>

          <div className="lp-hero-switcher" role="region" aria-label="Featured legal areas">
            <div className="lp-switcher-body">
              <div className="lp-switcher-thumb" aria-hidden="true">
                <img src={current.img} alt="" />
              </div>

              <div className="lp-switcher-text">
                <div className="lp-switcher-head">
                  <span className="lp-switcher-num">{current.num}</span>
                  <h2 className="lp-switcher-title">{current.title}</h2>
                </div>
                <p className="lp-switcher-desc">{current.desc}</p>
                <Link to={current.to} className="lp-switcher-link">
                  <span>{current.cta}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lp-switcher-tabs" role="tablist" aria-label="Select practice highlight">
              {HIGHLIGHTS.map((item, idx) => (
                <button
                  key={item.num}
                  type="button"
                  role="tab"
                  aria-selected={activeIdx === idx}
                  className={`lp-switcher-tab ${activeIdx === idx ? 'is-active' : ''}`}
                  onClick={() => setActiveIdx(idx)}
                >
                  {item.num}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
