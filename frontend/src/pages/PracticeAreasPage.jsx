import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import EditorialLayout from '../components/landing/EditorialLayout';

const PRACTICE_CATALOG = [
  {
    idx: '01',
    name: 'Criminal Defense',
    query: 'Criminal Defense',
    desc: 'Representation and consultation for bail applications, FIR matters, investigations, and criminal appeals.',
    topics: ['Anticipatory & regular bail', 'FIR quashing & defense counsel', 'Magistrate & sessions hearings']
  },
  {
    idx: '02',
    name: 'Family Law',
    query: 'Family Law',
    desc: 'Confidential legal guidance on marriage dissolution, child custody, maintenance claims, and domestic settlements.',
    topics: ['Mutual consent & contested divorce', 'Child custody & visitation', 'Maintenance & family settlements']
  },
  {
    idx: '03',
    name: 'Corporate Law',
    query: 'Corporate Law',
    desc: 'Commercial structuring, governance compliance, vendor agreements, and founder advisory for businesses.',
    topics: ['Shareholder & commercial contracts', 'Incorporation & compliance', 'Board & vendor disputes']
  },
  {
    idx: '04',
    name: 'Property Law',
    query: 'Property Law',
    desc: 'Title inspection, conveyance review, tenancy disagreements, and real estate dispute advisory.',
    topics: ['Sale deed & title verification', 'Landlord-tenant notices', 'Partition & possession suits']
  },
  {
    idx: '05',
    name: 'Civil Litigation',
    query: 'Civil Litigation',
    desc: 'Contract enforcement, monetary recovery notices, specific performance, and civil injunctions.',
    topics: ['Recovery & money suits', 'Breach of contract notices', 'Civil appeals & injunctions']
  },
  {
    idx: '06',
    name: 'Cyber Law',
    query: 'Cyber Law',
    desc: 'Remedies for online financial fraud, digital impersonation, account breaches, and IT Act compliance.',
    topics: ['Online fraud & phishing reports', 'Digital evidence preservation', 'Data privacy & intermediary notices']
  },
  {
    idx: '07',
    name: 'Labor & Employment',
    query: 'Labor & Employment Law',
    desc: 'Review of employment contracts, severance disputes, workplace grievances, and statutory compliance.',
    topics: ['Offer & non-compete review', 'Unpaid dues & termination', 'Workplace grievance compliance']
  },
  {
    idx: '08',
    name: 'Intellectual Property',
    query: 'Intellectual Property Law',
    desc: 'Trademark filings, copyright protection, infringement notices, and software licensing terms.',
    topics: ['Trademark objection replies', 'Copyright & licensing', 'Infringement take-down notices']
  },
  {
    idx: '09',
    name: 'Tax Law',
    query: 'Tax Law',
    desc: 'Consultation on assessment notices, indirect tax compliance, and appellate tax filings.',
    topics: ['GST & income tax notices', 'Filing & reply drafting', 'Tribunal appeals']
  },
  {
    idx: '10',
    name: 'Consumer Law',
    query: 'Consumer Law',
    desc: 'Filing consumer commission complaints for defective products, delayed housing, or deficient services.',
    topics: ['Deficiency of service notices', 'E-commerce & warranty claims', 'Consumer commission filings']
  },
  {
    idx: '11',
    name: 'Constitutional Law',
    query: 'Constitutional Law',
    desc: 'Writ petitions, public law questions, and fundamental rights advisory before High Courts.',
    topics: ['Writ petition review', 'Administrative action challenges', 'Statutory interpretation']
  }
];

const PracticeAreasPage = () => {
  return (
    <EditorialLayout title="Practice Areas">
      <section className="ep-hero" aria-labelledby="ep-practice-heading">
        <img src="/images/card-columns.jpg" alt="" aria-hidden="true" className="ep-hero-bg" />
        <div className="lp-container-narrow ep-hero-inner">
          <div className="ep-breadcrumb">
            <Link to="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>Practice Areas</span>
          </div>
          <h1 id="ep-practice-heading" className="ep-hero-title">
            Browse Bar-verified advocates by legal specialization
          </h1>
          <p className="ep-hero-sub">
            Select any legal category below to open the verified directory already filtered for that
            area of practice.
          </p>
          <div className="ep-hero-actions">
            <Link to="/find-lawyers" className="lp-btn-burgundy">
              View all specializations
            </Link>
            <Link to="/how-it-works" className="lp-btn-outline-dark">
              Read how consultations work
            </Link>
          </div>
        </div>
      </section>

      <section className="ep-band is-stone" aria-labelledby="ep-catalog-heading">
        <div className="lp-container-narrow">
          <div className="lp-section-head">
            <span className="lp-kicker">Practice directory</span>
            <h2 id="ep-catalog-heading" className="lp-section-title">
              Supported legal categories
            </h2>
            <p className="lp-section-sub">
              Each category links directly to approved advocates practicing in that field.
            </p>
          </div>

          <div className="ep-areas-grid">
            {PRACTICE_CATALOG.map((area) => (
              <article key={area.query} className="ep-area-card">
                <div className="ep-area-head">
                  <h3>{area.name}</h3>
                  <span className="ep-area-idx" aria-hidden="true">{area.idx}</span>
                </div>
                <p className="ep-area-desc">{area.desc}</p>
                <ul className="ep-area-topics">
                  {area.topics.map((topic) => (
                    <li key={topic}>{topic}</li>
                  ))}
                </ul>
                <Link
                  to={`/find-lawyers?specialization=${encodeURIComponent(area.query)}`}
                  className="ep-area-link"
                >
                  <span>Browse {area.name}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </EditorialLayout>
  );
};

export default PracticeAreasPage;
