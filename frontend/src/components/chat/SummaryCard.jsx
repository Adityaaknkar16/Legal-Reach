import React from 'react';
import { Scale, Wallet, Calendar } from 'lucide-react';

const ICON_MAP = {
  scale: Scale,
  wallet: Wallet,
  calendar: Calendar
};

const DEFAULT_STATS = [
  { label: 'Case Type', value: 'Civil Review', icon: 'scale' },
  { label: 'Consultation Fee', value: 'Rs. 1,500', icon: 'wallet' },
  { label: 'Next Date', value: 'TBD', icon: 'calendar' }
];

/**
 * Rich Consultation Summary bubble with 3 stat tiles.
 * @param {Object} props
 * @param {string} [props.text='Consultation Summary'] - Summary heading text.
 * @param {Array<{ label: string, value: string, icon?: string }>} [props.stats] - Three summary stat tiles.
 */
const SummaryCard = ({ text = 'Here is your Consultation Summary:', stats = DEFAULT_STATS }) => {
  const tiles = (stats?.length ? stats : DEFAULT_STATS).slice(0, 3);

  return (
    <div className="lr-summary-card">
      <div style={{ fontSize: '14px', fontWeight: 500 }}>{text}</div>
      <div className="lr-summary-grid">
        {tiles.map((stat, idx) => {
          const IconComponent = ICON_MAP[stat.icon] || Scale;
          return (
            <div key={idx} className="lr-stat-tile">
              <span className="lr-stat-label">
                <IconComponent size={12} />
                {stat.label}
              </span>
              <span className="lr-stat-value">{stat.value}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SummaryCard;
