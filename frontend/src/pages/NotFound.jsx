import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import './LegalPages.css';

const NotFound = () => (
  <main className="lr-notfound">
    <div className="lr-notfound-inner">
      <span className="lr-notfound-code">404</span>
      <h1>This page is not on the record</h1>
      <p>
        The address you followed does not exist or has moved. Head back to the directory, or return
        to the home page.
      </p>
      <div className="lr-doc-actions">
        <Link to="/" className="lr-doc-btn is-solid">
          Back to home
        </Link>
        <Link to="/find-lawyers" className="lr-doc-btn">
          Find lawyers <ArrowUpRight size={15} />
        </Link>
      </div>
    </div>
  </main>
);

export default NotFound;
