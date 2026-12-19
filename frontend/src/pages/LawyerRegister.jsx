import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  User,
  Briefcase,
  ShieldCheck,
  UploadCloud,
  ArrowRight
} from 'lucide-react';
import { API_URL } from '../config/env';
import CustomSelect from '../components/common/CustomSelect';
import StairsLoader from '../components/common/StairsLoader';
import BrandCrest from '../components/common/BrandCrest';
import '../styles/AuthTheme.css';
import './LawyerRegister.css';

const STATE_BAR_COUNCILS = [
  'Bar Council of Maharashtra & Goa',
  'Bar Council of Delhi',
  'Bar Council of Karnataka',
  'Bar Council of Tamil Nadu',
  'Bar Council of Uttar Pradesh',
  'Bar Council of Gujarat',
  'Bar Council of Rajasthan',
  'Bar Council of West Bengal',
  'Bar Council of Kerala',
  'Bar Council of Madhya Pradesh',
  'Bar Council of Andhra Pradesh',
  'Bar Council of Punjab & Haryana',
  'Bar Council of Telangana',
  'Other'
];

const SPECIALIZATIONS = [
  'Criminal Defense',
  'Family Law',
  'Corporate Law',
  'Civil Litigation',
  'Property Law',
  'Consumer Law',
  'Labor & Employment Law',
  'Tax Law',
  'Intellectual Property Law',
  'Constitutional Law',
  'Other'
];

const LawyerRegister = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    barCouncilRegNumber: '',
    stateBarCouncil: '',
    yearOfEnrollment: '',
    specialization: '',
    officeAddress: '',
    aadhaarNumber: '',
    panNumber: '',
    city: '',
    experience: '',
    bio: ''
  });

  const [files, setFiles] = useState({
    sanad: null,
    cop: null,
    governmentId: null
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e, docType) => {
    const file = e.target.files[0];
    if (!file) return;

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      setError(`${docType.toUpperCase()}: Only JPEG, PNG, and PDF files are allowed`);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(`${docType.toUpperCase()}: File size must be less than 5MB`);
      return;
    }

    setFiles((prev) => ({ ...prev, [docType]: file }));
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!files.sanad) {
      setError('Sanad (Bar Council ID Card) is mandatory!');
      return;
    }
    if (!files.cop) {
      setError('Certificate of Practice (COP) is mandatory!');
      return;
    }
    if (!files.governmentId) {
      setError('Government ID (Aadhaar/Passport) is mandatory!');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const formDataToSend = new FormData();
      Object.keys(formData).forEach((key) => {
        formDataToSend.append(key, formData[key]);
      });
      formDataToSend.append('sanad', files.sanad);
      formDataToSend.append('cop', files.cop);
      formDataToSend.append('governmentId', files.governmentId);

      await axios.post(`${API_URL}/api/new-lawyer/register`, formDataToSend, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      setSuccess(
        'Application submitted successfully! You will receive an email once your verification documents are approved.'
      );
      setTimeout(() => {
        navigate('/login');
      }, 2500);
    } catch (err) {
      console.error('Registration error:', err);
      setError(err.response?.data?.message || 'Error submitting application');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="lr-lawyer-reg-page">
      <div className="lr-lawyer-reg-shell">
        <header className="lr-lawyer-reg-hero">
          <span className="lr-lawyer-reg-pill">
            <BrandCrest size={20} fallback="scale" />
            <span>Advocate Onboarding</span>
          </span>
          <h1>Apply as a Verified Lawyer</h1>
          <p>
            Submit your bar credentials and practice details. Our admin team reviews every
            application before your profile goes live.
          </p>
        </header>

        <div className="lr-req-docs-banner">
          <h2>
            <ShieldCheck size={17} /> Required Verification Documents (JPG, PNG, or PDF · Max 5 MB)
          </h2>
          <div className="lr-req-docs-pills">
            <span className="lr-req-doc-chip">1. Sanad (Bar Council ID Card)</span>
            <span className="lr-req-doc-chip">2. Certificate of Practice (COP)</span>
            <span className="lr-req-doc-chip">3. Government ID (Aadhaar / Passport)</span>
          </div>
        </div>

        {error && (
          <div className="lr-auth-alert is-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="lr-auth-alert is-success" role="status">
            <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <section className="lr-reg-card">
            <h2>
              <User size={18} color="#166534" /> Personal Information
            </h2>
            <div className="lr-reg-grid">
              <div className="lr-reg-field is-full">
                <label htmlFor="lr-lreg-name">Full Name *</label>
                <input
                  id="lr-lreg-name"
                  name="name"
                  type="text"
                  placeholder="As per Bar Council ID"
                  onChange={handleChange}
                  className="lr-reg-input"
                  required
                />
              </div>

              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-email">Email Address *</label>
                <input
                  id="lr-lreg-email"
                  name="email"
                  type="email"
                  placeholder="your.email@example.com"
                  onChange={handleChange}
                  className="lr-reg-input"
                  required
                />
              </div>

              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-phone">Phone Number *</label>
                <input
                  id="lr-lreg-phone"
                  name="phone"
                  type="tel"
                  placeholder="10-digit mobile"
                  onChange={handleChange}
                  maxLength={10}
                  className="lr-reg-input"
                  required
                />
              </div>

              <div className="lr-reg-field is-full">
                <label htmlFor="lr-lreg-password">Password *</label>
                <div className="lr-auth-input-wrap">
                  <input
                    id="lr-lreg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create strong password (min 6 characters)"
                    onChange={handleChange}
                    className="lr-reg-input"
                    style={{ paddingRight: '44px' }}
                    required
                  />
                  <button
                    type="button"
                    className="lr-auth-eye-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            </div>
          </section>

          <section className="lr-reg-card">
            <h2>
              <Briefcase size={18} color="#166534" /> Professional &amp; Bar Details
            </h2>
            <div className="lr-reg-grid">
              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-bar">Bar Council Registration Number *</label>
                <input
                  id="lr-lreg-bar"
                  name="barCouncilRegNumber"
                  type="text"
                  placeholder="e.g., MAH/1234/2020"
                  onChange={handleChange}
                  className="lr-reg-input"
                  required
                />
              </div>

              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-council">State Bar Council *</label>
                <CustomSelect
                  id="lr-lreg-council"
                  name="stateBarCouncil"
                  value={formData.stateBarCouncil}
                  onChange={handleChange}
                  options={[
                    { value: '', label: 'Select State Bar Council' },
                    ...STATE_BAR_COUNCILS.map((council) => ({ value: council, label: council }))
                  ]}
                  placeholder="Select State Bar Council"
                  required
                />
              </div>

              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-year">Year of Enrollment *</label>
                <input
                  id="lr-lreg-year"
                  name="yearOfEnrollment"
                  type="text"
                  placeholder="e.g., 2015"
                  onChange={handleChange}
                  maxLength={4}
                  className="lr-reg-input"
                  required
                />
              </div>

              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-spec">Specialization *</label>
                <CustomSelect
                  id="lr-lreg-spec"
                  name="specialization"
                  value={formData.specialization}
                  onChange={handleChange}
                  options={[
                    { value: '', label: 'Select Specialization' },
                    ...SPECIALIZATIONS.map((spec) => ({ value: spec, label: spec }))
                  ]}
                  placeholder="Select Specialization"
                  required
                />
              </div>

              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-city">City *</label>
                <input
                  id="lr-lreg-city"
                  name="city"
                  type="text"
                  placeholder="e.g., Pune"
                  onChange={handleChange}
                  className="lr-reg-input"
                  required
                />
              </div>

              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-exp">Years of Experience</label>
                <input
                  id="lr-lreg-exp"
                  name="experience"
                  type="text"
                  placeholder="e.g., 5"
                  onChange={handleChange}
                  className="lr-reg-input"
                />
              </div>

              <div className="lr-reg-field is-full">
                <label htmlFor="lr-lreg-addr">Office / Chambers Address *</label>
                <textarea
                  id="lr-lreg-addr"
                  name="officeAddress"
                  placeholder="Complete office address for verification"
                  onChange={handleChange}
                  rows={3}
                  className="lr-reg-textarea"
                  required
                />
              </div>
            </div>
          </section>

          <section className="lr-reg-card">
            <h2>
              <ShieldCheck size={18} color="#166534" /> Identity Verification (KYC) &amp; Bio
            </h2>
            <div className="lr-reg-grid">
              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-aadhaar">Aadhaar Number (Optional)</label>
                <input
                  id="lr-lreg-aadhaar"
                  name="aadhaarNumber"
                  type="text"
                  placeholder="12-digit number"
                  onChange={handleChange}
                  maxLength={12}
                  className="lr-reg-input"
                />
              </div>

              <div className="lr-reg-field">
                <label htmlFor="lr-lreg-pan">PAN Number (Optional)</label>
                <input
                  id="lr-lreg-pan"
                  name="panNumber"
                  type="text"
                  placeholder="10-character PAN"
                  onChange={handleChange}
                  maxLength={10}
                  className="lr-reg-input"
                />
              </div>

              <div className="lr-reg-field is-full">
                <label htmlFor="lr-lreg-bio">Brief Practice Bio</label>
                <textarea
                  id="lr-lreg-bio"
                  name="bio"
                  placeholder="Tell clients about your experience, courts of practice, and expertise"
                  onChange={handleChange}
                  rows={3}
                  className="lr-reg-textarea"
                />
              </div>
            </div>
          </section>

          <section className="lr-reg-card">
            <h2>
              <UploadCloud size={18} color="#166534" /> Upload Verification Documents
            </h2>
            <div className="lr-reg-upload-grid">
              <div className="lr-reg-upload-box">
                <label htmlFor="lr-doc-sanad">1. Sanad (Bar Council ID) *</label>
                <input
                  id="lr-doc-sanad"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => handleFileChange(e, 'sanad')}
                  required
                />
                {files.sanad && (
                  <span className="lr-reg-file-ok">
                    <FileCheck2 size={14} /> {files.sanad.name} ({(files.sanad.size / 1024 / 1024).toFixed(2)} MB)
                  </span>
                )}
              </div>

              <div className="lr-reg-upload-box">
                <label htmlFor="lr-doc-cop">2. Certificate of Practice *</label>
                <input
                  id="lr-doc-cop"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => handleFileChange(e, 'cop')}
                  required
                />
                {files.cop && (
                  <span className="lr-reg-file-ok">
                    <FileCheck2 size={14} /> {files.cop.name} ({(files.cop.size / 1024 / 1024).toFixed(2)} MB)
                  </span>
                )}
              </div>

              <div className="lr-reg-upload-box">
                <label htmlFor="lr-doc-id">3. Government ID *</label>
                <input
                  id="lr-doc-id"
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => handleFileChange(e, 'governmentId')}
                  required
                />
                {files.governmentId && (
                  <span className="lr-reg-file-ok">
                    <FileCheck2 size={14} /> {files.governmentId.name} ({(files.governmentId.size / 1024 / 1024).toFixed(2)} MB)
                  </span>
                )}
              </div>
            </div>
          </section>

          <button type="submit" disabled={loading} className="btn fx-97 is-solid is-block">
            <span className="btn-label">
              {loading && <StairsLoader size="xs" decorative />}
              <span>{loading ? 'Uploading Documents...' : 'Submit Advocate Application'}</span>
              {!loading && <ArrowRight size={17} />}
            </span>
          </button>

          <div className="lr-reg-links">
            <span>
              Already registered? <Link to="/login">Sign in here</Link>
            </span>
            <span>
              Looking for legal help? <Link to="/signup">Register as Client</Link>
            </span>
          </div>
        </form>
      </div>
    </main>
  );
};

export default LawyerRegister;
