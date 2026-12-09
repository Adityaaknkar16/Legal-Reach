import React, { useEffect, useState } from 'react';
import Header from '../components/landing/Header';
import Hero from '../components/landing/Hero';
import ProofPlaceholder from '../components/landing/ProofPlaceholder';
import HowItWorks from '../components/landing/HowItWorks';
import FeatureBlock from '../components/landing/FeatureBlock';
import ForLawyers from '../components/landing/ForLawyers';
import PracticeAreas from '../components/landing/PracticeAreas';
import Trust from '../components/landing/Trust';
import Faq from '../components/landing/Faq';
import CtaBand from '../components/landing/CtaBand';
import Footer from '../components/landing/Footer';
import './LandingPage.css';

const THEME_KEY = 'lr_landing_theme';

const getInitialTheme = () => {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors in restricted browsers
  }
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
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
        <ProofPlaceholder items={[]} />
        <HowItWorks />
        <FeatureBlock />
        <ForLawyers />
        <PracticeAreas />
        <Trust />
        <Faq />
        <CtaBand />
      </main>
      <Footer theme={theme} onToggleTheme={toggleTheme} />
    </div>
  );
};

export default LandingPage;
