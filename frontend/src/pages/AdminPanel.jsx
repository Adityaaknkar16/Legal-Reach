import React, { useState, useEffect } from 'react';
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
  Check, 
  X, 
  ShieldCheck 
} from 'lucide-react';
import { AdminApplicationsSkeleton } from '../components/Skeleton';
import './AdminPanel.css';

const AdminPanel = () => {
  const [pendingLawyers, setPendingLawyers] = useState([]);
  const [allLawyers, setAllLawyers] = useState([]);
  const [activeTab, setActiveTab] = useState('pending');
  const [selectedLawyer, setSelectedLawyer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState({ type: '', text: '' });
  const [previewModal, setPreviewModal] = useState(null); // { url, publicId, type, title }
  const [pdfViewMode, setPdfViewMode] = useState('continuous'); // 'continuous' | 'pages' | 'proxy' | 'gdocs'
  const [pdfPage, setPdfPage] = useState(1);
  const [maxPageReached, setMaxPageReached] = useState(false);
  const [detectedPageCount, setDetectedPageCount] = useState(1);
  const navigate = useNavigate();

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user || user.role !== 'admin') {
      alert('Access denied. Admin only.');
      navigate('/login');
      return;
    }
    fetchLawyers();
  }, []);

  const fetchLawyers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const config = { headers: { Authorization: `Bearer ${token}` } };

      const pendingRes = await axios.get('http://localhost:3000/api/new-lawyer/pending', config);
      setPendingLawyers(pendingRes.data);

      const allRes = await axios.get('http://localhost:3000/api/new-lawyer/all', config);
      setAllLawyers(allRes.data);
    } catch (error) {
      console.error('Error fetching lawyers:', error);
      if (error.response?.status === 401 || error.response?.status === 403) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        alert('Your admin session has expired. Please log in again.');
        navigate('/login');
        return;
      }
      setStatusMessage({ type: 'error', text: 'Failed to fetch lawyer applications. Please check connection.' });
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (lawyerId) => {
    if (!window.confirm('Are you sure you want to approve this lawyer? They will be added to the main system.')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `http://localhost:3000/api/new-lawyer/approve/${lawyerId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStatusMessage({ type: 'success', text: 'Lawyer approved and added to system!' });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
      fetchLawyers();
      setSelectedLawyer(null);
    } catch (error) {
      console.error('Error approving lawyer:', error);
      setStatusMessage({ type: 'error', text: 'Failed to approve lawyer application.' });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    }
  };

  const handleReject = async (lawyerId) => {
    if (!window.confirm('Are you sure you want to reject this application?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `http://localhost:3000/api/new-lawyer/reject/${lawyerId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStatusMessage({ type: 'success', text: 'Lawyer application rejected.' });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
      fetchLawyers();
      setSelectedLawyer(null);
    } catch (error) {
      console.error('Error rejecting lawyer:', error);
      setStatusMessage({ type: 'error', text: 'Failed to reject lawyer application.' });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    }
  };

  const handleDelete = async (lawyerId) => {
    if (!window.confirm('Are you sure you want to permanently delete this application?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(
        `http://localhost:3000/api/new-lawyer/${lawyerId}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setStatusMessage({ type: 'success', text: 'Application deleted successfully.' });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
      fetchLawyers();
      setSelectedLawyer(null);
    } catch (error) {
      console.error('Error deleting lawyer:', error);
      setStatusMessage({ type: 'error', text: 'Failed to delete application.' });
      setTimeout(() => setStatusMessage({ type: '', text: '' }), 4000);
    }
  };

  // Handles in-app preview for Cloudinary URLs, local URLs, and legacy Base64
  const handleViewDocument = (documentUrl, docType = 'Document', publicId = '') => {
    if (!documentUrl) return;

    setPdfPage(1);
    setMaxPageReached(false);

    if (documentUrl.startsWith('data:')) {
      // Legacy Base64
      try {
        const base64Data = documentUrl.split(',')[1];
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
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
      } catch (e) {
        console.error('Base64 parse error:', e);
        window.open(documentUrl, '_blank');
      }
    } else {
      const isPDF = documentUrl.toLowerCase().includes('.pdf') || 
        documentUrl.toLowerCase().includes('application/pdf') ||
        docType.toLowerCase() === 'sanad' || docType.toLowerCase() === 'cop' ||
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

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <h1>Admin Panel - Lawyer Applications</h1>
        <button className="logout-btn" onClick={() => {
          localStorage.clear();
          navigate('/login');
        }}>Logout</button>
      </div>

      {statusMessage.text && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '12px 18px',
          borderRadius: '8px',
          marginBottom: '20px',
          fontSize: '14px',
          fontWeight: '500',
          backgroundColor: statusMessage.type === 'success' ? '#f0fdf4' : '#fef2f2',
          border: statusMessage.type === 'success' ? '1px solid #bbf7d0' : '1px solid #fecaca',
          color: statusMessage.type === 'success' ? '#15803d' : '#b91c1c'
        }}>
          {statusMessage.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{statusMessage.text}</span>
        </div>
      )}

      <div className="admin-tabs">
        <button 
          className={activeTab === 'pending' ? 'active' : ''}
          onClick={() => setActiveTab('pending')}
        >
          Pending Applications ({pendingLawyers.length})
        </button>
        <button 
          className={activeTab === 'all' ? 'active' : ''}
          onClick={() => setActiveTab('all')}
        >
          All Applications ({allLawyers.length})
        </button>
      </div>

      <div className="lawyer-list">
        {loading ? (
          <AdminApplicationsSkeleton count={3} />
        ) : (
          <>
            {activeTab === 'pending' && pendingLawyers.length === 0 && (
              <p className="empty-state">No pending applications</p>
            )}

            {activeTab === 'pending' && pendingLawyers.map(lawyer => (
              <div key={lawyer._id} className="lawyer-card">
                <div className="lawyer-info">
                  <h3>{lawyer.name}</h3>
                  <p><strong>Email:</strong> {lawyer.email}</p>
                  <p><strong>Bar Council Reg:</strong> {lawyer.barCouncilRegNumber}</p>
                  <p><strong>State:</strong> {lawyer.stateBarCouncil}</p>
                  <p><strong>Specialization:</strong> {lawyer.specialization}</p>
                  <p><strong>City:</strong> {lawyer.city}</p>
                  <p><strong>Phone:</strong> {lawyer.phone}</p>
                  <p className="status-badge status-pending">Status: {lawyer.status}</p>
                </div>
                <div className="lawyer-actions">
                  <button className="btn-view" onClick={() => setSelectedLawyer(lawyer)}>
                    View Details
                  </button>
                  <button className="btn-approve" onClick={() => handleApprove(lawyer._id)}>
                    Approve
                  </button>
                  <button className="btn-reject" onClick={() => handleReject(lawyer._id)}>
                    Reject
                  </button>
                </div>
              </div>
            ))}

            {activeTab === 'all' && allLawyers.map(lawyer => (
              <div key={lawyer._id} className="lawyer-card">
                <div className="lawyer-info">
                  <h3>{lawyer.name}</h3>
                  <p><strong>Email:</strong> {lawyer.email}</p>
                  <p><strong>Bar Council Reg:</strong> {lawyer.barCouncilRegNumber}</p>
                  <p><strong>Specialization:</strong> {lawyer.specialization}</p>
                  <p><strong>City:</strong> {lawyer.city}</p>
                  <p className={`status-badge status-${lawyer.status}`}>
                    Status: {lawyer.status}
                  </p>
                </div>
                <div className="lawyer-actions">
                  <button className="btn-view" onClick={() => setSelectedLawyer(lawyer)}>
                    View Details
                  </button>
                  {lawyer.status === 'pending' && (
                    <>
                      <button className="btn-approve" onClick={() => handleApprove(lawyer._id)}>
                        Approve
                      </button>
                      <button className="btn-reject" onClick={() => handleReject(lawyer._id)}>
                        Reject
                      </button>
                    </>
                  )}
                  <button className="btn-delete" onClick={() => handleDelete(lawyer._id)}>
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {selectedLawyer && (
        <div className="modal-overlay" onClick={() => setSelectedLawyer(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{selectedLawyer.name}</h2>
              <button className="modal-close" onClick={() => setSelectedLawyer(null)}>×</button>
            </div>
            
            <div className="modal-body">
              <div className="info-section">
                <h3>Personal Information</h3>
                <p><strong>Email:</strong> {selectedLawyer.email}</p>
                <p><strong>Phone:</strong> {selectedLawyer.phone}</p>
                <p><strong>City:</strong> {selectedLawyer.city}</p>
              </div>

              <div className="info-section">
                <h3>Professional Details</h3>
                <p><strong>Bar Council Registration Number:</strong> {selectedLawyer.barCouncilRegNumber}</p>
                <p><strong>State Bar Council:</strong> {selectedLawyer.stateBarCouncil}</p>
                <p><strong>Year of Enrollment:</strong> {selectedLawyer.yearOfEnrollment}</p>
                <p><strong>Specialization:</strong> {selectedLawyer.specialization}</p>
                <p><strong>Experience:</strong> {selectedLawyer.experience} years</p>
                <p><strong>Office Address:</strong> {selectedLawyer.officeAddress}</p>
              </div>

              <div className="info-section">
                <h3>Identity Verification (KYC)</h3>
                {selectedLawyer.aadhaarNumber && <p><strong>Aadhaar Number:</strong> {selectedLawyer.aadhaarNumber}</p>}
                {selectedLawyer.panNumber && <p><strong>PAN Number:</strong> {selectedLawyer.panNumber}</p>}
                {!selectedLawyer.aadhaarNumber && !selectedLawyer.panNumber && <p>No KYC details provided</p>}
              </div>

              <div className="info-section">
                <h3>Bio</h3>
                <p>{selectedLawyer.bio || 'No bio provided'}</p>
              </div>

              <div className="info-section">
                <h3>Verification Documents</h3>
                {selectedLawyer.verificationDocuments?.length > 0 ? (
                  <div className="documents-grid">
                    {selectedLawyer.verificationDocuments.map((doc, index) => {
                      const url = doc.documentUrl || '';
                      const isPDF = (doc.format === 'pdf') || 
                        url.toLowerCase().includes('.pdf') || 
                        url.toLowerCase().includes('application/pdf') ||
                        doc.documentType === 'sanad' || doc.documentType === 'cop' ||
                        (doc.publicId && !url.match(/\.(jpe?g|png|webp|gif)($|\?)/i) && !url.startsWith('data:image/'));

                      // For Cloudinary PDFs, page 1 can be loaded as a clean JPG thumbnail
                      const pdfThumbnail = isPDF && url.includes('cloudinary.com') 
                        ? (url.includes('/image/upload/') 
                            ? url.replace('/image/upload/', '/image/upload/pg_1,f_jpg,q_auto/')
                            : url.replace(/\.[a-zA-Z0-9]+($|\?)/i, '.jpg$1'))
                        : null;
                      
                      return (
                        <div key={index} className="document-item">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <span style={{ fontWeight: '700', fontSize: '13px', color: '#1e3a8a', textTransform: 'uppercase' }}>
                              {doc.documentType}
                            </span>
                            <span style={{ 
                              fontSize: '11px', 
                              padding: '2px 8px', 
                              borderRadius: '4px', 
                              backgroundColor: isPDF ? '#fee2e2' : '#eff6ff', 
                              color: isPDF ? '#dc2626' : '#2563eb', 
                              fontWeight: '600' 
                            }}>
                              {isPDF ? 'PDF' : 'IMAGE'}
                            </span>
                          </div>

                          <p style={{ margin: '4px 0 10px 0', fontSize: '12px', color: '#6b7280' }}>
                            Uploaded: {new Date(doc.uploadedAt || Date.now()).toLocaleDateString()}
                          </p>

                          {/* Interactive preview box */}
                          <div 
                            className="doc-preview-box"
                            onClick={() => handleViewDocument(url, doc.documentType, doc.publicId)}
                            title="Click to view full document"
                            style={{ cursor: 'pointer', minHeight: '140px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0', padding: '8px', overflow: 'hidden' }}
                          >
                            {isPDF ? (
                              pdfThumbnail ? (
                                <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  <img 
                                    src={pdfThumbnail} 
                                    alt={`${doc.documentType} preview`}
                                    style={{ maxWidth: '100%', maxHeight: '140px', objectFit: 'contain', borderRadius: '4px' }}
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                      if (e.currentTarget.nextSibling) {
                                        e.currentTarget.nextSibling.style.display = 'flex';
                                      }
                                    }}
                                  />
                                  <div style={{ display: 'none', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#dc2626' }}>
                                    <FileText size={40} />
                                    <span style={{ fontSize: '12px', fontWeight: '600', marginTop: '6px', color: '#1e3a8a' }}>{doc.documentType.toUpperCase()}</span>
                                    <span style={{ fontSize: '11px', color: '#64748b' }}>Click to view all pages</span>
                                  </div>
                                  <span style={{ 
                                    position: 'absolute', bottom: '4px', right: '4px', 
                                    backgroundColor: 'rgba(220, 38, 38, 0.9)', color: 'white', 
                                    fontSize: '10px', padding: '2px 6px', borderRadius: '3px', fontWeight: 'bold' 
                                  }}>
                                    PDF
                                  </span>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#dc2626' }}>
                                  <FileText size={40} />
                                  <span style={{ fontSize: '13px', fontWeight: '600', marginTop: '6px', color: '#1e3a8a' }}>{doc.documentType.toUpperCase()} (PDF)</span>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>Click to view document</span>
                                </div>
                              )
                            ) : (
                              <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <img 
                                  src={url} 
                                  alt={`${doc.documentType}`}
                                  style={{ maxWidth: '100%', maxHeight: '140px', objectFit: 'contain', borderRadius: '4px' }}
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    if (e.currentTarget.nextSibling) {
                                      e.currentTarget.nextSibling.style.display = 'flex';
                                    }
                                  }}
                                />
                                <div style={{ display: 'none', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#2563eb' }}>
                                  <FileText size={40} />
                                  <span style={{ fontSize: '12px', fontWeight: '600', marginTop: '6px', color: '#1e3a8a' }}>{doc.documentType.toUpperCase()}</span>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>Click to open</span>
                                </div>
                              </div>
                            )}
                          </div>
                          
                          <div style={{ marginTop: '12px' }}>
                            <button 
                              className="btn-download"
                              onClick={() => handleViewDocument(url, doc.documentType, doc.publicId)}
                              style={{ 
                                width: '100%',
                                padding: '9px 16px',
                                backgroundColor: '#1e3a8a',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '13px',
                                fontWeight: '600',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                transition: 'background-color 0.2s'
                              }}
                            >
                              <Eye size={15} /> View {isPDF ? 'PDF' : 'Document'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p>No documents uploaded</p>
                )}
              </div>
            </div>

            <div className="modal-footer">
              {selectedLawyer.status === 'pending' && (
                <>
                  <button className="btn-approve" onClick={() => handleApprove(selectedLawyer._id)}>
                    Approve & Add to System
                  </button>
                  <button className="btn-reject" onClick={() => handleReject(selectedLawyer._id)}>
                    Reject Application
                  </button>
                </>
              )}
              <button onClick={() => setSelectedLawyer(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Document Lightbox / In-App Viewer Modal */}
      {previewModal && (() => {
        const proxyPdfUrl = `http://localhost:3000/api/new-lawyer/document-proxy?url=${encodeURIComponent(previewModal.url)}&publicId=${encodeURIComponent(previewModal.publicId || '')}`;
        const openUrl = previewModal.type === 'pdf' ? proxyPdfUrl : previewModal.url;

        return (
          <div className="doc-modal-overlay" onClick={() => setPreviewModal(null)}>
            <div className="doc-modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="doc-modal-header" style={{ flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {previewModal.type === 'pdf' ? <FileText size={22} color="#dc2626" /> : <ImageIcon size={22} color="#2563eb" />}
                  <h3 style={{ margin: 0, fontSize: '17px', color: '#1e3a8a' }}>{previewModal.title}</h3>
                </div>

                {/* View Mode Toggle for PDFs */}
                {previewModal.type === 'pdf' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
                    <button 
                      onClick={() => setPdfViewMode('continuous')}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        border: 'none',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        backgroundColor: pdfViewMode === 'continuous' ? '#1e3a8a' : 'transparent',
                        color: pdfViewMode === 'continuous' ? 'white' : '#475569'
                      }}
                    >
                      All Pages (Continuous)
                    </button>
                    {previewModal.url.includes('cloudinary.com') && (
                      <button 
                        onClick={() => setPdfViewMode('image')}
                        style={{
                          padding: '5px 12px',
                          borderRadius: '6px',
                          border: 'none',
                          fontSize: '12px',
                          fontWeight: '600',
                          cursor: 'pointer',
                          backgroundColor: pdfViewMode === 'image' ? '#1e3a8a' : 'transparent',
                          color: pdfViewMode === 'image' ? 'white' : '#475569'
                        }}
                      >
                        Page-by-Page (Page {pdfPage})
                      </button>
                    )}
                    <button 
                      onClick={() => setPdfViewMode('proxy')}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        border: 'none',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        backgroundColor: pdfViewMode === 'proxy' ? '#1e3a8a' : 'transparent',
                        color: pdfViewMode === 'proxy' ? 'white' : '#475569'
                      }}
                    >
                      Native PDF Stream
                    </button>
                    <button 
                      onClick={() => setPdfViewMode('gdocs')}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        border: 'none',
                        fontSize: '12px',
                        fontWeight: '600',
                        cursor: 'pointer',
                        backgroundColor: pdfViewMode === 'gdocs' ? '#1e3a8a' : 'transparent',
                        color: pdfViewMode === 'gdocs' ? 'white' : '#475569'
                      }}
                    >
                      Google Docs
                    </button>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <a 
                    href={openUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    style={{
                      padding: '7px 15px',
                      backgroundColor: '#1e3a8a',
                      color: '#ffffff',
                      borderRadius: '6px',
                      textDecoration: 'none',
                      fontSize: '13px',
                      fontWeight: '600',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <ExternalLink size={14} /> Open in New Tab
                  </a>
                  <button 
                    className="modal-close" 
                    onClick={() => setPreviewModal(null)}
                    style={{ fontSize: '26px', border: 'none', background: 'none', cursor: 'pointer', color: '#6b7280', lineHeight: 1 }}
                  >
                    ×
                  </button>
                </div>
              </div>
              
              <div className="doc-modal-body" style={{ minHeight: '450px' }}>
                {previewModal.type === 'pdf' ? (
                  pdfViewMode === 'continuous' ? (
                    <div style={{ 
                      display: 'flex', 
                      flexDirection: 'column', 
                      alignItems: 'center', 
                      gap: '24px', 
                      padding: '16px', 
                      maxHeight: '74vh', 
                      overflowY: 'auto',
                      backgroundColor: '#334155',
                      borderRadius: '8px'
                    }}>
                      <div style={{ position: 'sticky', top: 0, zIndex: 10, backgroundColor: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(4px)', padding: '6px 16px', borderRadius: '20px', color: '#f8fafc', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>Scroll down to inspect all pages of this verification document</span>
                      </div>

                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(pageNum => {
                        const pageUrl = previewModal.url.includes('/image/upload/')
                          ? previewModal.url.replace('/image/upload/', `/image/upload/pg_${pageNum},f_jpg,q_auto/`).replace(/\.[a-zA-Z0-9]+($|\?)/i, '.jpg$1')
                          : `http://localhost:3000/api/new-lawyer/document-proxy?url=${encodeURIComponent(previewModal.url)}&publicId=${encodeURIComponent(previewModal.publicId || '')}&page=${pageNum}`;

                        return (
                          <div 
                            key={pageNum} 
                            id={`pdf-page-${pageNum}`}
                            style={{ 
                              display: 'flex', 
                              flexDirection: 'column', 
                              alignItems: 'center', 
                              width: '100%', 
                              maxWidth: '850px',
                              backgroundColor: '#ffffff',
                              borderRadius: '6px',
                              boxShadow: '0 8px 24px rgba(0,0,0,0.25)',
                              overflow: 'hidden'
                            }}
                          >
                            <div style={{ width: '100%', backgroundColor: '#f1f5f9', padding: '6px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0' }}>
                              <span style={{ fontSize: '12px', fontWeight: '700', color: '#1e3a8a' }}>PAGE {pageNum}</span>
                              <span style={{ fontSize: '11px', color: '#64748b' }}>{previewModal.title}</span>
                            </div>
                            <img 
                              src={pageUrl} 
                              alt={`Page ${pageNum}`}
                              style={{ width: '100%', height: 'auto', display: 'block' }}
                              onError={(e) => {
                                // If page > 1 fails, it means the document has fewer pages: hide the container
                                const container = document.getElementById(`pdf-page-${pageNum}`);
                                if (container) {
                                  container.style.display = 'none';
                                }
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : pdfViewMode === 'image' && previewModal.url.includes('cloudinary.com') ? (
                    <div style={{ textAlign: 'center', width: '100%', padding: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '14px', marginBottom: '14px' }}>
                        <button
                          onClick={() => {
                            setPdfPage(p => Math.max(1, p - 1));
                            setMaxPageReached(false);
                          }}
                          disabled={pdfPage <= 1}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: pdfPage <= 1 ? '#f1f5f9' : '#ffffff',
                            cursor: pdfPage <= 1 ? 'not-allowed' : 'pointer',
                            fontWeight: '600',
                            fontSize: '13px',
                            color: pdfPage <= 1 ? '#94a3b8' : '#1e3a8a',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                          }}
                        >
                          Previous Page
                        </button>
                        <span style={{ 
                          fontSize: '13px', 
                          fontWeight: '700', 
                          color: '#1e3a8a',
                          backgroundColor: '#e0e7ff',
                          padding: '4px 14px',
                          borderRadius: '20px'
                        }}>
                          Page {pdfPage}
                        </span>
                        <button
                          onClick={() => setPdfPage(p => p + 1)}
                          disabled={maxPageReached}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '6px',
                            border: '1px solid #cbd5e1',
                            backgroundColor: maxPageReached ? '#f1f5f9' : '#ffffff',
                            cursor: maxPageReached ? 'not-allowed' : 'pointer',
                            fontWeight: '600',
                            fontSize: '13px',
                            color: maxPageReached ? '#94a3b8' : '#1e3a8a',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                          }}
                        >
                          Next Page
                        </button>
                      </div>

                      <img 
                        key={pdfPage}
                        src={
                          previewModal.url.includes('/image/upload/') 
                            ? previewModal.url.replace('/image/upload/', `/image/upload/pg_${pdfPage},f_jpg,q_auto/`).replace(/\.[a-zA-Z0-9]+($|\?)/i, '.jpg$1')
                            : `http://localhost:3000/api/new-lawyer/document-proxy?url=${encodeURIComponent(previewModal.url)}&publicId=${encodeURIComponent(previewModal.publicId || '')}&page=${pdfPage}`
                        } 
                        alt={`Page ${pdfPage}`}
                        style={{ 
                          maxWidth: '100%', 
                          maxHeight: '66vh', 
                          objectFit: 'contain', 
                          borderRadius: '8px', 
                          boxShadow: '0 4px 15px rgba(0,0,0,0.12)' 
                        }}
                        onLoad={() => setMaxPageReached(false)}
                        onError={() => {
                          if (pdfPage > 1) {
                            setMaxPageReached(true);
                            setPdfPage(p => Math.max(1, p - 1));
                            alert(`Reached end of document. Page ${pdfPage - 1} was the last page.`);
                          } else {
                            setPdfViewMode('continuous');
                          }
                        }}
                      />
                      <p style={{ margin: '10px 0 0 0', fontSize: '12px', color: '#6b7280' }}>
                        Viewing Page {pdfPage}. Use Next / Previous buttons to navigate all pages, or switch to "All Pages (Continuous)" to scroll all pages together.
                      </p>
                    </div>
                  ) : pdfViewMode === 'gdocs' ? (
                    <iframe 
                      src={`https://docs.google.com/viewer?url=${encodeURIComponent(proxyPdfUrl)}&embedded=true`}
                      title="Google Docs PDF Preview"
                      style={{ width: '100%', height: '74vh', border: 'none', borderRadius: '8px' }}
                    />
                  ) : (
                    <iframe 
                      src={proxyPdfUrl} 
                      title="Streamed PDF Preview"
                      style={{ width: '100%', height: '74vh', border: 'none', borderRadius: '8px' }}
                    />
                  )
                ) : (
                  <img 
                    src={previewModal.url} 
                    alt="Document Preview"
                    style={{ maxWidth: '100%', maxHeight: '74vh', objectFit: 'contain', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  />
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default AdminPanel;