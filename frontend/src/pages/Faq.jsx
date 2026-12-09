import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import './LegalPages.css';

const FAQ_ITEMS = [
  {
    q: 'How are advocates verified?',
    a: 'Every advocate submits their Bar Council enrolment and identity documents after registering. An administrator reviews the application before the profile appears in the directory. Unverified applications stay pending and cannot be booked.'
  },
  {
    q: 'Are my messages really private?',
    a: 'Yes. Chat messages are encrypted in your browser before being sent, and the server only stores the encrypted result. Live consultations run peer-to-peer over WebRTC, so audio and video are not recorded on our servers.'
  },
  {
    q: 'How much does a consultation cost?',
    a: 'LegalReach does not set prices. Each advocate states their own fee and consultation mode on their profile. You can compare advocates by practice area, experience and city before booking.'
  },
  {
    q: 'Can I share documents before the consultation?',
    a: 'Yes. Once you are connected with an advocate you can upload PDFs, images and voice memos to the case document vault, then discuss them in chat or on a call.'
  },
  {
    q: 'How do I join as an advocate?',
    a: 'Use the advocate registration page to create an account and submit your enrolment details. You will be able to take clients once an administrator approves your application.'
  },
  {
    q: 'Can I use LegalReach on my phone?',
    a: 'Yes. The platform is responsive and works in current mobile browsers. Video consultations work best over a stable connection.'
  },
  {
    q: 'What if I cannot find the right lawyer?',
    a: 'Use the directory filters to narrow by practice area and city, or contact our team and we will help you find a suitable advocate.'
  }
];

const Faq = () => (
  <main className="lr-doc">
    <div className="lr-doc-container">
      <span className="lr-doc-kicker">Support</span>
      <h1>Frequently asked questions</h1>
      <p className="lr-doc-lede">
        Short answers about verification, privacy, pricing and getting started on LegalReach.
      </p>

      <div className="lr-faq">
        {FAQ_ITEMS.map((item) => (
          <details key={item.q} className="lr-faq-item">
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>

      <div className="lr-doc-actions">
        <Link to="/contact" className="lr-doc-btn is-solid">
          Still have a question <ArrowUpRight size={15} />
        </Link>
        <Link to="/find-lawyers" className="lr-doc-btn">
          Find lawyers
        </Link>
      </div>
    </div>
  </main>
);

export default Faq;
