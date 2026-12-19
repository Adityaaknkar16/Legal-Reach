import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useReveal } from './useReveal';

const HowItWorks = () => {
  const { ref, revealClass } = useReveal();

  return (
    <section id="how-it-works" className="lp-intro-band" aria-labelledby="lp-intro-title">
      <div ref={ref} className={`lp-container-narrow ${revealClass}`}>
        <div className="lp-dropcap-heading">
          <span className="lp-dropcap-big" aria-hidden="true">L</span>
          <h2 id="lp-intro-title" className="lp-intro-title">
            egalReach Counsel
            <span>Bar-verified advocates &amp; private online consultations</span>
          </h2>
        </div>

        <div className="lp-intro-columns">
          <div>
            <p>
              LegalReach connects individuals and businesses directly with advocates whose Bar
              Council enrollment numbers, State Bar details, and Practice Certificates are reviewed
              before appearing in the public directory.
            </p>
            <p>
              Browse specialists by practice domain, city, and years of experience without opaque
              intermediaries or unverified listings.
            </p>
            <p>
              Request video, voice, or in-person appointment slots that lock automatically to
              prevent double booking, and export confirmed sessions directly to your calendar.
            </p>
          </div>

          <div>
            <p>
              Once connected, your consultation thread uses device-to-device encryption so legal
              notices, agreements, and case documents stay private between you and your advocate.
            </p>
            <p>
              Join scheduled consultations right in your browser over live voice and video calls
              with simple mute, camera, and call history controls.
            </p>
            <p>
              <Link to="/how-it-works" className="lp-practice-text-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span>See how consultations work</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
              {' · '}
              <Link to="/about" className="lp-practice-text-link">
                About LegalReach
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HowItWorks;
