import React, { useEffect, useState } from 'react';
import Header from '../components/landing/Header';
import Hero from '../components/landing/Hero';
import HowItWorks from '../components/landing/HowItWorks';
import PracticeAreas from '../components/landing/PracticeAreas';
import FeatureBlock from '../components/landing/FeatureBlock';
import ForLawyers from '../components/landing/ForLawyers';
import Trust from '../components/landing/Trust';
import Faq from '../components/landing/Faq';
import Footer from '../components/landing/Footer';
import './LandingPage.css';
import './EditorialPages.css';

const THEME_KEY = 'lr_classic_theme';

const getInitialTheme = () => {
  try {
    window.localStorage.removeItem('lr_landing_theme');
    window.localStorage.removeItem('lr_editorial_theme');
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors in restricted browsers
  }
  return 'light';
};

const LandingPage = () => {
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div className="lp-page" data-theme={theme}>
      <Header theme={theme} onToggleTheme={toggleTheme} />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <HowItWorks />
        <PracticeAreas />
        <FeatureBlock />
        <ForLawyers />
        <Trust />
        <Faq />
      </main>
      <Footer theme={theme} onToggleTheme={toggleTheme} />
    </div>
  );
};

export default LandingPage;
