import React, { useEffect } from 'react';
import Header from './Header';
import Footer from './Footer';
import '../../pages/LandingPage.css';
import '../../pages/EditorialPages.css';

const EditorialLayout = ({ children, title }) => {
  useEffect(() => {
    if (title) {
      document.title = `${title} | LegalReach`;
    }
  }, [title]);

  return (
    <div className="lp-page">
      <Header />
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </div>
  );
};

export default EditorialLayout;
