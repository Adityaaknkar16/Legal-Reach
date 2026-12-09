import React from 'react';

const SectionHeading = ({ index, kicker, title, sub, action }) => (
  <header className="lr-sec-head" data-reveal>
    <div className="lr-sec-head-meta">
      {index && <span className="lr-sec-index">{index}</span>}
      {kicker && <span className="lr-sec-kicker">{kicker}</span>}
    </div>
    <div className="lr-sec-head-body">
      <h2 className="lr-sec-title">{title}</h2>
      {sub && <p className="lr-sec-sub">{sub}</p>}
    </div>
    {action && <div className="lr-sec-action">{action}</div>}
  </header>
);

export default SectionHeading;
