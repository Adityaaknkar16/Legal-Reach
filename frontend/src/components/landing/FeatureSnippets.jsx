import React from 'react';
import {
  Calendar,
  CheckCheck,
  FileText,
  Mic,
  Paperclip,
  PhoneOff,
  Search,
  Video
} from 'lucide-react';

const rowBoxStyle = {
  padding: '10px 12px',
  borderRadius: '10px',
  border: '1px solid var(--lp-border)',
  background: 'var(--lp-surface)'
};

const SnippetHeader = ({ title }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '8px',
      marginBottom: '12px'
    }}
  >
    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--lp-ink)' }}>{title}</span>
    <span className="lp-preview-pill">Preview</span>
  </div>
);

const SearchSnippet = () => (
  <div className="lp-snippet-box" aria-hidden="true">
    <SnippetHeader title="Advocate directory filter" />
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '12px' }}>
      <span className="lp-preview-pill">
        <Search size={11} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
        Criminal Defense
      </span>
      <span className="lp-preview-pill">Bengaluru</span>
      <span className="lp-preview-pill">5+ yrs experience</span>
    </div>
    <div style={rowBoxStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
        <strong style={{ fontSize: '13px', color: 'var(--lp-ink)' }}>Adv. Siddharth Rao</strong>
        <span className="lp-preview-pill">View profile</span>
      </div>
      <div style={{ fontSize: '12px', color: 'var(--lp-muted)', marginTop: '4px' }}>
        KAR/1842/2015 · Bengaluru · 10 yrs at bar
      </div>
    </div>
  </div>
);

const ChatSnippet = () => (
  <div className="lp-snippet-box" aria-hidden="true">
    <SnippetHeader title="Consultation thread · Encrypted" />
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={rowBoxStyle}>
        <div style={{ fontSize: '12px', color: 'var(--lp-ink)' }}>
          Please upload the signed lease annexure before our call.
        </div>
      </div>
      <div
        style={{
          ...rowBoxStyle,
          background: 'var(--lp-mint)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px'
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600, color: 'var(--lp-ink)' }}>
          <FileText size={14} />
          Lease_Annexure_2026.pdf
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--lp-green-ink)' }}>
          1.4 MB
          <CheckCheck size={13} />
        </span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--lp-muted)' }}>
        <Paperclip size={12} />
        <span>PDF or image attachment, up to 10 MB</span>
      </div>
    </div>
  </div>
);

const VideoSnippet = () => (
  <div className="lp-snippet-box" aria-hidden="true">
    <SnippetHeader title="Virtual chamber · 12:08" />
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '12px' }}>
      <div style={{ ...rowBoxStyle, textAlign: 'center', padding: '18px 8px' }}>
        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--lp-ink)' }}>Adv. Nidhi Verma</div>
        <div style={{ fontSize: '11px', color: 'var(--lp-green-ink)', marginTop: '2px' }}>Speaking</div>
      </div>
      <div style={{ ...rowBoxStyle, textAlign: 'center', padding: '18px 8px' }}>
        <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--lp-ink)' }}>You</div>
        <div style={{ fontSize: '11px', color: 'var(--lp-muted)', marginTop: '2px' }}>Camera on</div>
      </div>
    </div>
    <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
      <span className="lp-preview-pill"><Mic size={13} /></span>
      <span className="lp-preview-pill"><Video size={13} /></span>
      <span className="lp-preview-pill"><PhoneOff size={13} /></span>
    </div>
  </div>
);

const AppointmentsSnippet = () => (
  <div className="lp-snippet-box" aria-hidden="true">
    <SnippetHeader title="Book consultation slot" />
    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
      <span className="lp-preview-pill">Video</span>
      <span className="lp-preview-pill">Voice</span>
      <span className="lp-preview-pill">In-person</span>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '10px' }}>
      <div style={{ ...rowBoxStyle, fontSize: '12px', color: 'var(--lp-ink)' }}>10:00 AM</div>
      <div style={{ ...rowBoxStyle, fontSize: '12px', color: 'var(--lp-muted)', opacity: 0.6 }}>11:30 AM · Booked</div>
      <div style={{ ...rowBoxStyle, fontSize: '12px', fontWeight: 600, background: 'var(--lp-mint)', color: 'var(--lp-green-ink)' }}>
        02:00 PM · Selected
      </div>
      <div style={{ ...rowBoxStyle, fontSize: '12px', color: 'var(--lp-ink)' }}>04:30 PM</div>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--lp-muted)' }}>
      <Calendar size={12} />
      <span>Downloadable .ics calendar file upon booking</span>
    </div>
  </div>
);

const SNIPPET_MAP = {
  search: SearchSnippet,
  chat: ChatSnippet,
  video: VideoSnippet,
  appointments: AppointmentsSnippet
};

const FeatureSnippets = ({ kind }) => {
  const Component = SNIPPET_MAP[kind] || SearchSnippet;
  return <Component />;
};

export default FeatureSnippets;
