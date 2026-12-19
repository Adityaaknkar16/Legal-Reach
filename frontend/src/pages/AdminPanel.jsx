import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
  ExternalLink,
  FileText,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Eye,
  X,
  ShieldCheck,
  Search,
  RotateCw,
  UserCheck,
  Briefcase,
  Scale,
  BadgeCheck
} from 'lucide-react';
import { AdminApplicationsSkeleton, StairsLoader } from '../components/Skeleton';
import { API_URL } from '../config/env';
import './AdminPanel.css';

const getStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const AdminPanel = () => {
  const [pendingLawyers, setPendingLawyers] = useState([]);
  const [allLawyers, setAllLawyers] = useState([]);
  const [activeTab, setActiveTab] = useState('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLawyer, setSelectedLawyer] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'approve'|'reject'|'delete', lawyer }
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [previewModal, setPreviewModal] = useState(null);
  const [docToken, setDocToken] = useState('');
  const [pdfViewMode, setPdfViewMode] = useState('continuous');
  const [pdfPage, setPdfPage] = useState(1);
  const [maxPageReached, setMaxPageReached] = useState(false);
  const navigate = useNavigate();

  const fetchLawyers = useCallback(async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const config = { headers: { Authorization: `Bearer ${token}` } };
      const [pendingRes, allRes, docTokenRes] = await Promise.all([
        axios.get(`${API_URL}/api/new-lawyer/pending`, config),
        axios.get(`${API_URL}/api/new-lawyer/all`, config),
        axios.get(`${API_URL}/api/new-lawyer/doc-token`, config).catch(() => ({ data: { docToken: '' } }))
      ]);
      setPendingLawyers(Array.isArray(pendingRes.data) ? pendingRes.data : []);
      setAllLawyers(Array.isArray(allRes.data) ? allRes.data : []);
      setDocToken(docTokenRes.data?.docToken || '');
    } catch (error) {
      console.error('Error fetching lawyers:', error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
        return;
      }
      setStatusMessage({
        type: 'error',
        text: 'Failed to fetch lawyer applications. Please check server connection.'
      });
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    const user = getStoredUser();
    if (!user || user.role !== 'admin') {
      navigate('/login');
      return;
    }
    fetchLawyers();
  }, [fetchLawyers, navigate]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (confirmAction) {
        setConfirmAction(null);
      } else if (previewModal) {
        setPreviewModal(null);
      } else if (selectedLawyer) {
        setSelectedLawyer(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction, previewModal, selectedLawyer]);

  const executeConfirmedAction = async () => {
    if (!confirmAction?.lawyer?._id || submitting) return;
    const { type, lawyer } = confirmAction;
    const token = localStorage.getItem('token');
    const headers = { Authorization: `Bearer ${token}` };

    try {
      setSubmitting(true);
      if (type === 'approve') {
        await axios.put(`${API_URL}/api/new-lawyer/approve/${lawyer._id}`, {}, { headers });
        setStatusMessage({ type: 'success', text: `${lawyer.name} approved and added to directory!` });
      } else if (type === 'reject') {
        await axios.put(`${API_URL}/api/new-lawyer/reject/${lawyer._id}`, {}, { headers });
        setStatusMessage({ type: 'success', text: `Application for ${lawyer.name} rejected.` });
      } else if (type === 'delete') {
        await axios.delete(`${API_URL}/api/new-lawyer/${lawyer._id}`, { headers });
        setStatusMessage({ type: 'success', text: `Application for ${lawyer.name} deleted.` });
      }
      setConfirmAction(null);
      setSelectedLawyer(null);
      await fetchLawyers();
    } catch (error) {
      console.error(`Error during ${type}:`, error);
      setStatusMessage({
        type: 'error',
        text: error.response?.data?.message || `Failed to ${type} application.`
      });
      setConfirmAction(null);
    } finally {
      setSubmitting(false);
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4500);
    }
  };

  const handleViewDocument = (documentUrl, docType = 'Document', publicId = '') => {
    if (!documentUrl) return;
    setPdfPage(1);
    setMaxPageReached(false);

    if (documentUrl.startsWith('data:')) {
      try {
        const base64Data = documentUrl.split(',')[1];
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i += 1) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const mimeType = documentUrl.split(',')[0].split(':')[1].split(';')[0];
        const blob = new Blob([byteArray], { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        setPdfViewMode('proxy');
        setPreviewModal({
          url: blobUrl,
          publicId,
          type: mimeType.includes('pdf') ? 'pdf' : 'image',
          title: `${docType.toUpperCase()} Verification Document`
        });
      } catch {
        window.open(documentUrl, '_blank');
      }
    } else {
      const isPDF =
        documentUrl.toLowerCase().includes('.pdf') ||
        documentUrl.toLowerCase().includes('application/pdf') ||
        docType.toLowerCase() === 'sanad' ||
        docType.toLowerCase() === 'cop' ||
        (publicId && !documentUrl.match(/\.(jpe?g|png|webp|gif)($|\?)/i));
      setPdfViewMode(isPDF ? 'continuous' : 'image');
      setPreviewModal({
        url: documentUrl,
        publicId,
        type: isPDF ? 'pdf' : 'image',
        title: `${docType.toUpperCase()} Verification Document`
      });
    }
  };

  const approvedCount = useMemo(
    () => allLawyers.filter((l) => l.status === 'approved').length,
    [allLawyers]
  );

  const visibleApplications = useMemo(() => {
    const source = activeTab === 'pending' ? pendingLawyers : allLawyers;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return source;
    return source.filter((item) =>
      [item.name, item.email, item.city, item.specialization, item.barCouncilRegNumber]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  }, [activeTab, pendingLawyers, allLawyers, searchQuery]);

  return (
    <main className="lr-admin-page">
      <div className="lr-admin-shell">
        <header className="lr-admin-hero">
          <div>
            <span className="lr-admin-eyebrow">
              <ShieldCheck size={13} /> Bar Council Verification Console
            </span>
            <h1>Lawyer Applications &amp; KYC</h1>
            <p>
              Inspect applicant credentials, review Sanad / COP / Identity documents, and approve
              verified advocates into LegalReach.
            </p>
          </div>

          <div className="lr-admin-stats-group">
            <div className="lr-admin-stat-tile">
              <div className="lr-admin-stat-num is-lime">{pendingLawyers.length}</div>
              <div className="lr-admin-stat-label">Pending Review</div>
            </div>
            <div className="lr-admin-stat-tile">
              <div className="lr-admin-stat-num">{approvedCount}</div>
              <div className="lr-admin-stat-label">Approved</div>
            </div>
            <div className="lr-admin-stat-tile">
              <div className="lr-admin-stat-num">{allLawyers.length}</div>
              <div className="lr-admin-stat-label">Total Records</div>
            </div>
            <button
              type="button"
              onClick={fetchLawyers}
              className="lr-admin-refresh-btn"
              title="Refresh applications"
            >
              <RotateCw size={15} /> Refresh
            </button>
          </div>
        </header>

        {statusMessage.text && (
          <div
            role="status"
            className={`lr-admin-alert ${statusMessage.type === 'success' ? 'is-success' : 'is-error'}`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            ) : (
              <AlertCircle size={18} style={{ flexShrink: 0 }} />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <div className="lr-admin-toolbar">
          <div className="lr-admin-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pending'}
              className={`lr-admin-tab-btn ${activeTab === 'pending' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('pending')}
            >
              <span>Pending Applications</span>
              <span className="lr-tab-count">{pendingLawyers.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              className={`lr-admin-tab-btn ${activeTab === 'all' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('all')}
            >
              <span>All Applications</span>
              <span className="lr-tab-count">{allLawyers.length}</span>
            </button>
          </div>

          <div className="lr-admin-search-wrap">
            <Search size={16} className="lr-admin-search-icon" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search name, city, Bar ID..."
              aria-label="Search applications"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="lr-admin-search-input"
            />
          </div>
        </div>

        <section className="lr-app-list" aria-label="Lawyer application queue">
          {loading ? (
            <AdminApplicationsSkeleton count={3} />
          ) : visibleApplications.length === 0 ? (
            <div className="lr-admin-empty">
              <div
                style={{
                  width: '54px',
                  height: '54px',
                  borderRadius: '50%',
                  background: '#e8f1ec',
                  color: '#166534',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <Scale size={24} />
              </div>
              <h3 style={{ margin: 0, color: '#0b0f0e', fontSize: '18px' }}>
                {searchQuery.trim()
                  ? 'No applications match your search'
                  : activeTab === 'pending'
                    ? 'All caught up — no pending applications'
                    : 'No lawyer applications recorded yet'}
              </h3>
              <p style={{ margin: 0, fontSize: '14px' }}>
                {searchQuery.trim()
                  ? 'Try clearing your search keyword.'
                  : 'New advocate submissions will appear here automatically for KYC inspection.'}
              </p>
            </div>
          ) : (
            visibleApplications.map((lawyer) => {
              const initial = (lawyer.name || 'A').trim().charAt(0).toUpperCase();
              const statusClass =
                lawyer.status === 'approved'
                  ? 'is-approved'
                  : lawyer.status === 'rejected'
                    ? 'is-rejected'
                    : 'is-pending';
              const docCount = lawyer.verificationDocuments?.length || 0;

              return (
                <article key={lawyer._id} className="lr-app-card">
                  <div className="lr-app-main">
                    <div className="lr-app-head">
                      <div className="lr-app-avatar">{initial}</div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <h3 className="lr-app-name">{lawyer.name}</h3>
                        <div className="lr-app-pills">
                          <span className="lr-spec-pill">
                            {lawyer.specialization || 'General Practice'}
                          </span>
                          <span className={`lr-status-pill ${statusClass}`}>
                            {lawyer.status || 'pending'}
                          </span>
                          <span className="lr-spec-pill" style={{ background: '#f4f8f5' }}>
                            {docCount} {docCount === 1 ? 'Document' : 'Documents'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="lr-app-meta-grid">
                      <div className="lr-app-meta-tile">
                        <span>Email</span>
                        <strong>{lawyer.email}</strong>
                      </div>
                      <div className="lr-app-meta-tile">
                        <span>Bar Council Reg</span>
                        <strong>{lawyer.barCouncilRegNumber || 'Not provided'}</strong>
                      </div>
                      <div className="lr-app-meta-tile">
                        <span>State Bar Council</span>
                        <strong>{lawyer.stateBarCouncil || 'Not provided'}</strong>
                      </div>
                      <div className="lr-app-meta-tile">
                        <span>City &amp; Phone</span>
                        <strong>
                          {lawyer.city || '—'} · {lawyer.phone || '—'}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="lr-app-actions">
                    <button
                      type="button"
                      className="lr-act-btn is-view"
                      onClick={() => setSelectedLawyer(lawyer)}
                    >
                      <Eye size={15} /> View Details
                    </button>

                    {lawyer.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          className="lr-act-btn is-approve"
                          onClick={() => setConfirmAction({ type: 'approve', lawyer })}
                        >
                          <CheckCircle2 size={15} /> Approve
                        </button>
                        <button
                          type="button"
                          className="lr-act-btn is-reject"
                          onClick={() => setConfirmAction({ type: 'reject', lawyer })}
                        >
                          <X size={15} /> Reject
                        </button>
                      </>
                    )}

                    {activeTab === 'all' && (
                      <button
                        type="button"
                        className="lr-act-btn is-delete"
                        onClick={() => setConfirmAction({ type: 'delete', lawyer })}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>

      {/* Application Details & KYC Verification Modal */}
      {selectedLawyer && (
        <div
          className="lr-admin-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Applicant details and KYC documents"
          onClick={() => setSelectedLawyer(null)}
        >
          <div className="lr-admin-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="lr-admin-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <div className="lr-app-avatar">
                  {(selectedLawyer.name || 'A').trim().charAt(0).toUpperCase()}
                </div>
                <div>
                  <h2 style={{ margin: '0 0 3px', fontSize: '20px', fontWeight: 600 }}>
                    {selectedLawyer.name}
                  </h2>
                  <div style={{ fontSize: '13px', color: '#a3afa8' }}>
                    {selectedLawyer.email} · {selectedLawyer.specialization || 'Legal Practice'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="lr-modal-close-circle"
                onClick={() => setSelectedLawyer(null)}
                aria-label="Close application modal"
              >
                <X size={17} />
              </button>
            </div>

            <div className="lr-admin-modal-body">
              <div className="lr-modal-section-card">
                <h3 className="lr-modal-section-title">
                  <Briefcase size={17} color="#166534" /> Personal &amp; Bar Credentials
                </h3>
                <div className="lr-kyc-grid">
                  <div className="lr-kyc-tile">
                    <span>Email</span>
                    <strong>{selectedLawyer.email}</strong>
                  </div>
                  <div className="lr-kyc-tile">
                    <span>Phone</span>
                    <strong>{selectedLawyer.phone || 'Not provided'}</strong>
                  </div>
                  <div className="lr-kyc-tile">
                    <span>City</span>
                    <strong>{selectedLawyer.city || 'Not provided'}</strong>
                  </div>
                  <div className="lr-kyc-tile">
                    <span>Bar Council Reg #</span>
                    <strong>{selectedLawyer.barCouncilRegNumber || 'Not provided'}</strong>
                  </div>
                  <div className="lr-kyc-tile">
                    <span>State Bar Council</span>
                    <strong>{selectedLawyer.stateBarCouncil || 'Not provided'}</strong>
                  </div>
                  <div className="lr-kyc-tile">
                    <span>Enrollment &amp; Experience</span>
                    <strong>
                      {selectedLawyer.yearOfEnrollment || '—'} ·{' '}
                      {selectedLawyer.experience ? `${selectedLawyer.experience} yrs` : '—'}
                    </strong>
                  </div>
                </div>
                {selectedLawyer.officeAddress && (
                  <div className="lr-kyc-tile" style={{ marginTop: '12px' }}>
                    <span>Office Address</span>
                    <strong>{selectedLawyer.officeAddress}</strong>
                  </div>
                )}
              </div>

              <div className="lr-modal-section-card">
                <h3 className="lr-modal-section-title">
                  <BadgeCheck size={17} color="#166534" /> Identity Verification (KYC) &amp; Bio
                </h3>
                <div className="lr-kyc-grid">
                  <div className="lr-kyc-tile">
                    <span>Aadhaar Number</span>
                    <strong>{selectedLawyer.aadhaarNumber || 'Not provided'}</strong>
                  </div>
                  <div className="lr-kyc-tile">
                    <span>PAN Number</span>
                    <strong>{selectedLawyer.panNumber || 'Not provided'}</strong>
                  </div>
                </div>
                <div className="lr-kyc-tile" style={{ marginTop: '12px' }}>
                  <span>Applicant Bio</span>
                  <strong style={{ fontWeight: 500, lineHeight: 1.55 }}>
                    {selectedLawyer.bio || 'No bio provided'}
                  </strong>
                </div>
              </div>

              <div className="lr-modal-section-card">
                <h3 className="lr-modal-section-title">
                  <ShieldCheck size={17} color="#166534" /> Verification Documents
                </h3>

                {selectedLawyer.verificationDocuments?.length > 0 ? (
                  <div className="lr-docs-grid">
                    {selectedLawyer.verificationDocuments.map((doc, index) => {
                      const url = doc.documentUrl || '';
                      const isPDF =
                        doc.format === 'pdf' ||
                        url.toLowerCase().includes('.pdf') ||
                        url.toLowerCase().includes('application/pdf') ||
                        doc.documentType === 'sanad' ||
                        doc.documentType === 'cop' ||
                        (doc.publicId &&
                          !url.match(/\.(jpe?g|png|webp|gif)($|\?)/i) &&
                          !url.startsWith('data:image/'));

                      const pdfThumbnail =
                        isPDF && url.includes('cloudinary.com')
                          ? url.includes('/image/upload/')
                            ? url.replace('/image/upload/', '/image/upload/pg_1,f_jpg,q_auto/')
                            : url.replace(/\.[a-zA-Z0-9]+($|\?)/i, '.jpg$1')
                          : null;

                      return (
                        <div key={index} className="lr-doc-card">
                          <div className="lr-doc-head">
                            <span className="lr-doc-title">{doc.documentType}</span>
                            <span className={`lr-doc-type-badge ${isPDF ? '' : 'is-image'}`}>
                              {isPDF ? 'PDF' : 'IMAGE'}
                            </span>
                          </div>

                          <div style={{ fontSize: '12px', color: '#55605a' }}>
                            Uploaded: {new Date(doc.uploadedAt || Date.now()).toLocaleDateString()}
                          </div>

                          <div
                            className="lr-doc-preview-frame"
                            onClick={() => handleViewDocument(url, doc.documentType, doc.publicId)}
                            title="Click to inspect full document"
                          >
                            {isPDF ? (
                              pdfThumbnail ? (
                                <>
                                  <img
                                    src={pdfThumbnail}
                                    alt={`${doc.documentType} preview`}
                                    style={{ maxWidth: '100%', maxHeight: '140px', objectFit: 'contain' }}
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      if (e.currentTarget.nextSibling) {
                                        e.currentTarget.nextSibling.style.display = 'flex';
                                      }
                                    }}
                                  />
                                  <div
                                    style={{
                                      display: 'none',
                                      flexDirection: 'column',
                                      alignItems: 'center',
                                      color: '#dc2626',
                                      gap: '6px'
                                    }}
                                  >
                                    <FileText size={36} />
                                    <span style={{ fontSize: '12px', fontWeight: 600 }}>
                                      Click to view pages
                                    </span>
                                  </div>
                                </>
                              ) : (
                                <div
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    color: '#dc2626',
                                    gap: '6px'
                                  }}
                                >
                                  <FileText size={36} />
                                  <span style={{ fontSize: '12px', fontWeight: 600 }}>
                                    Click to view PDF
                                  </span>
                                </div>
                              )
                            ) : (
                              <img
                                src={url}
                                alt={doc.documentType}
                                style={{ maxWidth: '100%', maxHeight: '140px', objectFit: 'contain' }}
                              />
                            )}
                          </div>

                          <button
                            type="button"
                            className="lr-doc-preview-btn"
                            onClick={() => handleViewDocument(url, doc.documentType, doc.publicId)}
                          >
                            <Eye size={14} /> View {isPDF ? 'PDF' : 'Document'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p style={{ margin: 0, color: '#55605a', fontSize: '14px' }}>
                    No documents uploaded
                  </p>
                )}
              </div>
            </div>

            <div className="lr-admin-modal-footer">
              {selectedLawyer.status === 'pending' && (
                <>
                  <button
                    type="button"
                    className="lr-act-btn is-approve"
                    onClick={() => setConfirmAction({ type: 'approve', lawyer: selectedLawyer })}
                  >
                    <UserCheck size={15} /> Approve &amp; Add to System
                  </button>
                  <button
                    type="button"
                    className="lr-act-btn is-reject"
                    onClick={() => setConfirmAction({ type: 'reject', lawyer: selectedLawyer })}
                  >
                    <X size={15} /> Reject Application
                  </button>
                </>
              )}
              <button
                type="button"
                className="lr-act-btn is-delete"
                onClick={() => setSelectedLawyer(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* In-App Confirmation Dialog */}
      {confirmAction && (
        <div
          className="lr-admin-modal-overlay"
          style={{ zIndex: 9950 }}
          role="dialog"
          aria-modal="true"
          aria-label="Confirm admin action"
          onClick={() => !submitting && setConfirmAction(null)}
        >
          <div className="lr-confirm-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, fontSize: '19px', fontWeight: 700 }}>
              {confirmAction.type === 'approve'
                ? 'Approve Advocate Application?'
                : confirmAction.type === 'reject'
                  ? 'Reject Application?'
                  : 'Delete Application Record?'}
            </h3>
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.55, color: '#55605a' }}>
              {confirmAction.type === 'approve'
                ? `${confirmAction.lawyer.name} will be added to the live verified directory immediately.`
                : confirmAction.type === 'reject'
                  ? `Are you sure you want to reject ${confirmAction.lawyer.name}'s application?`
                  : `Permanently delete the application record for ${confirmAction.lawyer.name}? This cannot be undone.`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
              <button
                type="button"
                className="lr-act-btn is-delete"
                disabled={submitting}
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`lr-act-btn ${
                  confirmAction.type === 'approve' ? 'is-approve' : 'is-reject'
                }`}
                disabled={submitting}
                onClick={executeConfirmedAction}
              >
                {submitting && <StairsLoader size="xs" decorative />}
                <span>
                  {submitting
                    ? 'Processing...'
                    : confirmAction.type === 'approve'
                      ? 'Confirm Approve'
                      : confirmAction.type === 'reject'
                        ? 'Confirm Reject'
                        : 'Confirm Delete'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Lightbox / PDF Multi-Page Viewer */}
      {previewModal && (() => {
        const docAuthParam = docToken ? `&docToken=${encodeURIComponent(docToken)}` : '';
        const proxyPdfUrl = `${API_URL}/api/new-lawyer/document-proxy?url=${encodeURIComponent(previewModal.url)}&publicId=${encodeURIComponent(previewModal.publicId || '')}${docAuthParam}`;
        const openUrl = previewModal.type === 'pdf' ? proxyPdfUrl : previewModal.url;

        return (
          <div
            className="lr-admin-modal-overlay"
            style={{ zIndex: 9900 }}
            role="dialog"
            aria-modal="true"
            aria-label="Document preview viewer"
            onClick={() => setPreviewModal(null)}
          >
            <div className="lr-lightbox-card" onClick={(e) => e.stopPropagation()}>
              <div className="lr-lightbox-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {previewModal.type === 'pdf' ? (
                    <FileText size={20} color="#cff83e" />
                  ) : (
                    <ImageIcon size={20} color="#cff83e" />
                  )}
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 600 }}>
                    {previewModal.title}
                  </h3>
                </div>

                {previewModal.type === 'pdf' && (
                  <div className="lr-mode-switcher">
                    <button
                      type="button"
                      className={`lr-mode-btn ${pdfViewMode === 'continuous' ? 'is-active' : ''}`}
                      onClick={() => setPdfViewMode('continuous')}
                    >
                      All Pages
                    </button>
                    {previewModal.url.includes('cloudinary.com') && (
                      <button
                        type="button"
                        className={`lr-mode-btn ${pdfViewMode === 'image' ? 'is-active' : ''}`}
                        onClick={() => setPdfViewMode('image')}
                      >
                        Page {pdfPage}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`lr-mode-btn ${pdfViewMode === 'proxy' ? 'is-active' : ''}`}
                      onClick={() => setPdfViewMode('proxy')}
                    >
                      Native PDF
                    </button>
                    <button
                      type="button"
                      className={`lr-mode-btn ${pdfViewMode === 'gdocs' ? 'is-active' : ''}`}
                      onClick={() => setPdfViewMode('gdocs')}
                    >
                      Google Docs
                    </button>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <a
                    href={openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      padding: '7px 14px',
                      backgroundColor: '#cff83e',
                      color: '#0b0f0e',
                      borderRadius: '9999px',
                      textDecoration: 'none',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <ExternalLink size={13} /> Open New Tab
                  </a>
                  <button
                    type="button"
                    className="lr-modal-close-circle"
                    onClick={() => setPreviewModal(null)}
                    aria-label="Close document viewer"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>

              <div
                style={{
                  padding: '16px',
                  overflowY: 'auto',
                  background: '#141918',
                  minHeight: '460px',
                  flex: 1
                }}
              >
                {previewModal.type === 'pdf' ? (
                  pdfViewMode === 'continuous' ? (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '20px',
                        maxHeight: '72vh',
                        overflowY: 'auto'
                      }}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((pageNum) => {
                        const pageUrl = previewModal.url.includes('/image/upload/')
                          ? previewModal.url
                              .replace('/image/upload/', `/image/upload/pg_${pageNum},f_jpg,q_auto/`)
                              .replace(/\.[a-zA-Z0-9]+($|\?)/i, '.jpg$1')
                          : `${API_URL}/api/new-lawyer/document-proxy?url=${encodeURIComponent(
                              previewModal.url
                            )}&publicId=${encodeURIComponent(
                              previewModal.publicId || ''
                            )}&page=${pageNum}${docAuthParam}`;

                        return (
                          <div
                            key={pageNum}
                            id={`pdf-page-${pageNum}`}
                            style={{
                              width: '100%',
                              maxWidth: '820px',
                              background: '#ffffff',
                              borderRadius: '14px',
                              overflow: 'hidden',
                              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)'
                            }}
                          >
                            <div
                              style={{
                                background: '#f4f8f5',
                                padding: '7px 16px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '12px',
                                fontWeight: 700,
                                borderBottom: '1px solid #e5eae7'
                              }}
                            >
                              <span>PAGE {pageNum}</span>
                              <span style={{ color: '#55605a', fontWeight: 500 }}>
                                {previewModal.title}
                              </span>
                            </div>
                            <img
                              src={pageUrl}
                              alt={`Page ${pageNum}`}
                              style={{ width: '100%', height: 'auto', display: 'block' }}
                              onError={() => {
                                const container = document.getElementById(`pdf-page-${pageNum}`);
                                if (container) container.style.display = 'none';
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : pdfViewMode === 'image' && previewModal.url.includes('cloudinary.com') ? (
                    <div style={{ textAlign: 'center', padding: '10px' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '12px',
                          marginBottom: '14px'
                        }}
                      >
                        <button
                          type="button"
                          className="lr-act-btn is-delete"
                          onClick={() => {
                            setPdfPage((p) => Math.max(1, p - 1));
                            setMaxPageReached(false);
                          }}
                          disabled={pdfPage <= 1}
                        >
                          Previous
                        </button>
                        <span
                          style={{
                            color: '#0b0f0e',
                            background: '#cff83e',
                            padding: '5px 14px',
                            borderRadius: '9999px',
                            fontSize: '13px',
                            fontWeight: 700
                          }}
                        >
                          Page {pdfPage}
                        </span>
                        <button
                          type="button"
                          className="lr-act-btn is-delete"
                          onClick={() => setPdfPage((p) => p + 1)}
                          disabled={maxPageReached}
                        >
                          Next
                        </button>
                      </div>

                      <img
                        key={pdfPage}
                        src={
                          previewModal.url.includes('/image/upload/')
                            ? previewModal.url
                                .replace('/image/upload/', `/image/upload/pg_${pdfPage},f_jpg,q_auto/`)
                                .replace(/\.[a-zA-Z0-9]+($|\?)/i, '.jpg$1')
                            : `${API_URL}/api/new-lawyer/document-proxy?url=${encodeURIComponent(
                                previewModal.url
                              )}&publicId=${encodeURIComponent(
                                previewModal.publicId || ''
                              )}&page=${pdfPage}${docAuthParam}`
                        }
                        alt={`Page ${pdfPage}`}
                        style={{
                          maxWidth: '100%',
                          maxHeight: '64vh',
                          objectFit: 'contain',
                          borderRadius: '12px'
                        }}
                        onLoad={() => setMaxPageReached(false)}
                        onError={() => {
                          if (pdfPage > 1) {
                            setMaxPageReached(true);
                            setPdfPage((p) => Math.max(1, p - 1));
                          } else {
                            setPdfViewMode('continuous');
                          }
                        }}
                      />
                    </div>
                  ) : pdfViewMode === 'gdocs' ? (
                    <iframe
                      src={`https://docs.google.com/viewer?url=${encodeURIComponent(
                        proxyPdfUrl
                      )}&embedded=true`}
                      title="Google Docs PDF Preview"
                      style={{ width: '100%', height: '72vh', border: 'none', borderRadius: '12px' }}
                    />
                  ) : (
                    <iframe
                      src={proxyPdfUrl}
                      title="Streamed PDF Preview"
                      style={{ width: '100%', height: '72vh', border: 'none', borderRadius: '12px' }}
                    />
                  )
                ) : (
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <img
                      src={previewModal.url}
                      alt="Document Preview"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '72vh',
                        objectFit: 'contain',
                        borderRadius: '12px'
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </main>
  );
};

export default AdminPanel;
