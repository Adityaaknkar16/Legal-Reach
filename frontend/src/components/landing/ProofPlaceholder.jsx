import React from 'react';

/**
 * Hidden-by-default placeholder for verified social proof (client quotes, metrics, or chamber logos).
 * Pass `items` once verified real proof data is ready to display.
 */
const ProofPlaceholder = ({ items = [] }) => {
  if (!items || items.length === 0) {
    return null;
  }

  return (
    <section className="lp-section lp-section--soft" aria-label="Verified client feedback">
      <div className="lp-container">
        <div className="lp-steps-grid">
          {items.map((item) => (
            <blockquote key={item.id} className="lp-step-card">
              <p>{item.quote}</p>
              <footer>{item.author}</footer>
            </blockquote>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ProofPlaceholder;
