import React from 'react';
import StairsLoader from './common/StairsLoader';
import './Skeleton.css';

export { StairsLoader };

export const SkeletonBox = ({
  width = '100%',
  height = '16px',
  borderRadius = '6px',
  style = {},
  className = ''
}) => (
  <span
    aria-hidden="true"
    className={`lr-skeleton ${className}`}
    style={{ width, height, borderRadius, ...style }}
  />
);

export const SkeletonCircle = ({ size = 48, style = {} }) => (
  <span
    aria-hidden="true"
    className="lr-skeleton lr-skeleton-circle"
    style={{ width: `${size}px`, height: `${size}px`, ...style }}
  />
);

export const SkeletonText = ({ lines = 3, widths = ['100%', '88%', '70%'] }) => (
  <div className="lr-skeleton-stack" aria-hidden="true">
    {Array.from({ length: lines }).map((_, idx) => (
      <SkeletonBox
        key={idx}
        width={widths[idx % widths.length]}
        height="13px"
      />
    ))}
  </div>
);

export const LawyerCardSkeleton = ({ count = 6 }) => (
  <div className="results-grid" aria-busy="true" aria-label="Loading lawyers">
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="lr-skeleton-card">
        <div className="lr-skeleton-row">
          <SkeletonCircle size={46} />
          <div className="lr-skeleton-stack">
            <SkeletonBox width="65%" height="18px" />
            <SkeletonBox width="45%" height="20px" borderRadius="12px" />
          </div>
        </div>
        <SkeletonText lines={3} widths={['85%', '70%', '78%']} />
        <SkeletonBox width="100%" height="38px" borderRadius="8px" style={{ marginTop: '6px' }} />
      </div>
    ))}
  </div>
);

export const ServiceSkeleton = () => (
  <div className="service-wrapper" aria-busy="true" aria-label="Loading services">
    <div className="service-container">
      <div className="lr-loading-banner">
        <StairsLoader size="md" color="#8c1d1e" label="Loading LegalReach workspace..." />
      </div>
      <SkeletonBox width="200px" height="28px" style={{ marginBottom: '24px' }} />
      <SkeletonBox width="160px" height="20px" style={{ marginBottom: '16px' }} />
      <div className="card-list">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="lr-skeleton-card" style={{ alignItems: 'center' }}>
            <SkeletonCircle size={110} />
            <SkeletonBox width="60%" height="18px" />
            <SkeletonBox width="45%" height="14px" />
            <SkeletonBox width="100%" height="38px" borderRadius="8px" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const LawyerDetailsSkeleton = () => (
  <div className="details-container" aria-busy="true" aria-label="Loading lawyer profile">
    <div className="lr-loading-banner">
      <StairsLoader size="md" color="#8c1d1e" label="Loading advocate profile & availability..." />
    </div>
    <div className="lr-skeleton-card" style={{ marginBottom: '24px', padding: '28px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
        <div className="lr-skeleton-row">
          <SkeletonCircle size={84} />
          <div className="lr-skeleton-stack" style={{ minWidth: '220px' }}>
            <SkeletonBox width="210px" height="26px" />
            <SkeletonBox width="150px" height="16px" />
            <SkeletonBox width="110px" height="14px" />
          </div>
        </div>
        <SkeletonBox width="200px" height="42px" borderRadius="8px" />
      </div>
    </div>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
      <div className="lr-skeleton-card" style={{ padding: '24px' }}>
        <SkeletonBox width="220px" height="22px" style={{ marginBottom: '8px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="lr-skeleton-stack">
              <SkeletonBox width="60%" height="12px" />
              <SkeletonBox width="85%" height="16px" />
            </div>
          ))}
        </div>
        <SkeletonBox width="160px" height="20px" style={{ marginTop: '14px' }} />
        <SkeletonText lines={3} />
      </div>

      <div className="lr-skeleton-card" style={{ padding: '24px', height: 'fit-content' }}>
        <SkeletonBox width="190px" height="22px" style={{ marginBottom: '8px' }} />
        <SkeletonBox width="100px" height="14px" />
        <SkeletonBox width="100%" height="42px" borderRadius="8px" />
        <SkeletonBox width="100px" height="14px" />
        <SkeletonBox width="100%" height="42px" borderRadius="8px" />
        <SkeletonBox width="100%" height="44px" borderRadius="8px" style={{ marginTop: '8px' }} />
      </div>
    </div>
  </div>
);

export const DashboardCardsSkeleton = ({ count = 3 }) => (
  <div aria-busy="true" aria-label="Loading dashboard data">
    <div className="lr-loading-banner">
      <StairsLoader size="md" color="#8c1d1e" label="Loading consultations..." />
    </div>
    <div className="appointments-grid">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="lr-skeleton-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <SkeletonBox width="55%" height="20px" />
            <SkeletonBox width="85px" height="24px" borderRadius="20px" />
          </div>
          <SkeletonBox width="42%" height="14px" />
          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <SkeletonBox width="70%" height="13px" />
            <SkeletonBox width="55%" height="13px" />
            <SkeletonBox width="80%" height="13px" />
          </div>
          <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
            <SkeletonBox width="140px" height="36px" borderRadius="8px" />
            <SkeletonBox width="80px" height="36px" borderRadius="8px" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const LawyerDashboardSkeleton = () => (
  <div className="dashboard-container" aria-busy="true" aria-label="Loading lawyer dashboard">
    <div className="lr-loading-banner">
      <StairsLoader size="md" color="#8c1d1e" label="Loading chamber dashboard..." />
    </div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '28px', flexWrap: 'wrap', gap: '16px' }}>
      <div className="lr-skeleton-stack">
        <SkeletonBox width="260px" height="32px" />
        <SkeletonBox width="200px" height="16px" />
      </div>
      <SkeletonBox width="175px" height="40px" borderRadius="8px" />
    </div>

    {Array.from({ length: 3 }).map((_, sectionIdx) => (
      <div key={sectionIdx} className="section">
        <SkeletonBox width="240px" height="22px" style={{ marginBottom: '18px' }} />
        <div className="lr-skeleton-stack" style={{ gap: '14px' }}>
          {Array.from({ length: 2 }).map((__, cardIdx) => (
            <div key={cardIdx} className="lr-skeleton-admin-card" style={{ padding: '18px' }}>
              <div className="lr-skeleton-stack">
                <SkeletonBox width="40%" height="18px" />
                <SkeletonBox width="60%" height="14px" />
              </div>
              <div className="lr-skeleton-actions">
                <SkeletonBox width="90px" height="34px" borderRadius="6px" />
                <SkeletonBox width="90px" height="34px" borderRadius="6px" />
              </div>
            </div>
          ))}
        </div>
      </div>
    ))}
  </div>
);

export const AdminApplicationsSkeleton = ({ count = 3 }) => (
  <div className="lawyer-list" aria-busy="true" aria-label="Loading applications">
    <div className="lr-loading-banner" style={{ marginBottom: '4px' }}>
      <StairsLoader size="md" color="#8c1d1e" label="Loading advocate applications..." />
    </div>
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="lr-skeleton-admin-card">
        <div className="lr-skeleton-stack" style={{ maxWidth: '480px' }}>
          <SkeletonBox width="210px" height="22px" style={{ marginBottom: '6px' }} />
          <SkeletonBox width="75%" height="14px" />
          <SkeletonBox width="60%" height="14px" />
          <SkeletonBox width="65%" height="14px" />
          <SkeletonBox width="50%" height="14px" />
          <SkeletonBox width="120px" height="24px" borderRadius="12px" style={{ marginTop: '4px' }} />
        </div>
        <div className="lr-skeleton-actions">
          <SkeletonBox width="110px" height="38px" borderRadius="6px" />
          <SkeletonBox width="95px" height="38px" borderRadius="6px" />
          <SkeletonBox width="90px" height="38px" borderRadius="6px" />
        </div>
      </div>
    ))}
  </div>
);

export const EditProfileSkeleton = () => (
  <div className="edit-profile-container" aria-busy="true" aria-label="Loading profile">
    <div className="edit-profile-card">
      <div className="lr-loading-banner">
        <StairsLoader size="md" color="#8c1d1e" label="Loading profile settings..." />
      </div>
      <SkeletonBox width="140px" height="16px" style={{ marginBottom: '20px' }} />
      <SkeletonBox width="180px" height="28px" style={{ marginBottom: '8px' }} />
      <SkeletonBox width="320px" height="15px" style={{ marginBottom: '28px' }} />

      <div className="lr-skeleton-row" style={{ marginBottom: '28px' }}>
        <SkeletonCircle size={96} />
        <div className="lr-skeleton-stack">
          <SkeletonBox width="140px" height="18px" />
          <SkeletonBox width="240px" height="14px" />
          <SkeletonBox width="120px" height="36px" borderRadius="8px" />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '18px' }}>
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="lr-skeleton-stack">
            <SkeletonBox width="45%" height="14px" />
            <SkeletonBox width="100%" height="42px" borderRadius="8px" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const VaultSkeleton = ({ count = 6 }) => (
  <div aria-busy="true" aria-label="Loading documents">
    <div className="lr-loading-banner">
      <StairsLoader size="md" color="#8c1d1e" label="Loading encrypted case vault..." />
    </div>
    <div className="lr-skeleton-grid">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="lr-skeleton-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <SkeletonBox width="85px" height="22px" borderRadius="12px" />
            <SkeletonBox width="60px" height="18px" borderRadius="10px" />
          </div>
          <div className="lr-skeleton-row">
            <SkeletonBox width="32px" height="36px" borderRadius="6px" />
            <div className="lr-skeleton-stack">
              <SkeletonBox width="78%" height="16px" />
              <SkeletonBox width="55%" height="12px" />
            </div>
          </div>
          <SkeletonText lines={2} widths={['90%', '65%']} />
          <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
            <SkeletonBox width="100%" height="36px" borderRadius="8px" />
            <SkeletonBox width="40px" height="36px" borderRadius="8px" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const CallHistorySkeleton = ({ count = 4 }) => (
  <div className="lr-skeleton-stack" style={{ gap: '14px' }} aria-busy="true" aria-label="Loading call history">
    <div className="lr-loading-banner" style={{ marginBottom: 0 }}>
      <StairsLoader size="md" color="#8c1d1e" label="Loading call logs..." />
    </div>
    {Array.from({ length: count }).map((_, idx) => (
      <div key={idx} className="lr-skeleton-admin-card" style={{ padding: '18px' }}>
        <div className="lr-skeleton-row" style={{ flex: 1 }}>
          <SkeletonCircle size={44} />
          <div className="lr-skeleton-stack">
            <SkeletonBox width="42%" height="18px" />
            <SkeletonBox width="70%" height="13px" />
          </div>
        </div>
        <div className="lr-skeleton-actions">
          <SkeletonBox width="78px" height="34px" borderRadius="8px" />
          <SkeletonBox width="78px" height="34px" borderRadius="8px" />
        </div>
      </div>
    ))}
  </div>
);

export const ChatHistorySkeleton = ({ count = 5 }) => (
  <div className="lr-skeleton-chat" aria-busy="true" aria-label="Loading messages">
    <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0 4px' }}>
      <StairsLoader size="sm" color="#8c1d1e" label="Decrypting conversation..." />
    </div>
    {Array.from({ length: count }).map((_, idx) => {
      const isMine = idx % 2 === 1;
      const bubbleWidth = idx % 3 === 0 ? '58%' : isMine ? '44%' : '50%';
      return (
        <div key={idx} className={`lr-skeleton-bubble-row ${isMine ? 'mine' : 'theirs'}`}>
          <SkeletonBox
            width={bubbleWidth}
            height="46px"
            borderRadius="12px"
          />
        </div>
      );
    })}
  </div>
);
