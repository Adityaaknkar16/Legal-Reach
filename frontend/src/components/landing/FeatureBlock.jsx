import React from 'react';
import { Check } from 'lucide-react';
import { useReveal } from './useReveal';
import FeatureSnippets from './FeatureSnippets';

const FEATURES = [
  {
    id: 'search',
    kicker: 'Advocate directory',
    title: 'Filter lawyers by practice area, city, and experience',
    description:
      'Narrow the directory to advocates practicing in your matter and jurisdiction before requesting time.',
    points: [
      'Filter by Criminal, Civil, Corporate, Family, IP, and Cyber specializations',
      'Match by city and minimum years of practice',
      'Inspect Bar Council registration details directly on profile cards'
    ]
  },
  {
    id: 'chat',
    kicker: 'Messaging & files',
    title: 'Real-time chat with document attachments',
    description:
      'Discuss case facts and share scanned notices, contracts, or PDFs inside an organized consultation thread.',
    points: [
      'Client-side encryption protects message text and shared files',
      'Track sent, delivered, and read status indicators',
      'Drag and drop PDF or image documents up to 10 MB'
    ]
  },
  {
    id: 'video',
    kicker: 'Live consultations',
    title: 'In-browser video and voice calls',
    description:
      'Join scheduled legal consultations directly from your browser with live controls and audio fallback.',
    points: [
      'Peer-to-peer WebRTC media connection between client and lawyer',
      'Switch between camera video and audio-only mode mid-call',
      'Quick keyboard mute toggle and call quality indicator'
    ]
  },
  {
    id: 'appointments',
    kicker: 'Scheduling',
    title: 'Structured booking without back-and-forth emails',
    description:
      'Choose a consultation mode and open time slot while advocates manage requests from their dashboard.',
    points: [
      'Pick video, voice, or in-person consultation formats',
      'Booked slots lock automatically to prevent double scheduling',
      'Export confirmed bookings to your calendar as an .ics file'
    ]
  }
];

const FeatureBlock = () => {
  const { ref, revealClass } = useReveal();

  return (
    <section id="features" className="lp-section" aria-labelledby="lp-features-title">
      <div ref={ref} className={`lp-container ${revealClass}`}>
        <div className="lp-section-head">
          <span className="lp-kicker">Core workflow</span>
          <h2 id="lp-features-title" className="lp-section-title">
            Tools built around real legal consultations
          </h2>
          <p className="lp-section-sub">
            From filtering advocates to sharing case files and meeting live, every step stays in
            one place.
          </p>
        </div>

        <div className="lp-features-stack">
          {FEATURES.map((item, idx) => (
            <div
              key={item.id}
              className={`lp-feature-row ${idx % 2 === 1 ? 'is-reverse' : ''}`}
            >
              <div className="lp-feature-visual">
                <FeatureSnippets kind={item.id} />
              </div>

              <div className="lp-feature-copy">
                <span className="lp-kicker">{item.kicker}</span>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <ul className="lp-feature-points">
                  {item.points.map((point) => (
                    <li key={point}>
                      <Check size={16} aria-hidden="true" style={{ color: 'var(--lp-green)' }} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeatureBlock;
