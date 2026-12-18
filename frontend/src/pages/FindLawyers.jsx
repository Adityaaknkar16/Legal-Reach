import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import {
  Search,
  MapPin,
  SlidersHorizontal,
  ShieldCheck,
  Briefcase,
  Award,
  Phone,
  ArrowRight,
  Scale,
  X,
  RotateCw
} from 'lucide-react';
import { LawyerCardSkeleton } from '../components/Skeleton';
import CustomSelect from '../components/common/CustomSelect';
import { API_URL } from '../config/env';
import './FindLawyers.css';

const SPECIALIZATIONS = [
  'All Specializations',
  'Criminal Defense',
  'Family Law',
  'Corporate Law',
  'Property Law',
  'Civil Litigation',
  'Consumer Law',
  'Labor & Employment Law',
  'Tax Law',
  'Intellectual Property Law',
  'Cyber Law',
  'Constitutional Law'
];

const QUICK_PILLS = [
  'All Specializations',
  'Criminal Defense',
  'Family Law',
  'Corporate Law',
  'Property Law',
  'Civil Litigation'
];

const parseExperienceYears = (val) => {
  const num = parseInt(String(val || ''), 10);
  return Number.isNaN(num) ? 0 : num;
};

const PAGE_CHUNK_SIZE = 12;

const FindLawyers = () => {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchInputRef = useRef(null);
  const sentinelRef = useRef(null);

  const [lawyers, setLawyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_CHUNK_SIZE);
  const [fetchError, setFetchError] = useState('');
  const [wakingUp, setWakingUp] = useState(false);

  const [searchName, setSearchName] = useState(
    () => searchParams.get('q') || location.state?.searchName || location.state?.query || ''
  );
  const [searchCity, setSearchCity] = useState(
    () => searchParams.get('city') || location.state?.searchCity || ''
  );
  const [debouncedName, setDebouncedName] = useState(searchName);
  const [debouncedCity, setDebouncedCity] = useState(searchCity);
  const [selectedSpecialization, setSelectedSpecialization] = useState(
    () => searchParams.get('specialization') || location.state?.filterSpecialization || ''
  );
  const [sortBy, setSortBy] = useState(() => searchParams.get('sort') || 'recommended');

  useEffect(() => {
    if (searchParams.get('focusSearch') === '1') {
      searchInputRef.current?.focus();
    }
  }, [searchParams]);

  // 300ms debounce on typed keyword & city filters
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedName(searchName);
      setDebouncedCity(searchCity);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchName, searchCity]);

  // Sync active filters to URL query parameters
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedName.trim()) next.set('q', debouncedName.trim());
    if (debouncedCity.trim()) next.set('city', debouncedCity.trim());
    if (selectedSpecialization && selectedSpecialization !== 'All Specializations') {
      next.set('specialization', selectedSpecialization);
    }
    if (sortBy && sortBy !== 'recommended') {
      next.set('sort', sortBy);
    }
    setSearchParams(next, { replace: true });
    setVisibleCount(PAGE_CHUNK_SIZE);
  }, [debouncedName, debouncedCity, selectedSpecialization, sortBy, setSearchParams]);

  useEffect(() => {
    if (!location.state) return;
    if (location.state.searchName !== undefined || location.state.query !== undefined) {
      const nextQ = location.state.searchName || location.state.query || '';
      setSearchName(nextQ);
      setDebouncedName(nextQ);
    }
    if (location.state.searchCity !== undefined) {
      const nextC = location.state.searchCity || '';
      setSearchCity(nextC);
      setDebouncedCity(nextC);
    }
    if (location.state.filterSpecialization !== undefined) {
      setSelectedSpecialization(location.state.filterSpecialization || '');
    }
  }, [location.state]);

  const fetchLawyers = useCallback(async () => {
    const slowTimer = window.setTimeout(() => setWakingUp(true), 3500);
    try {
      setLoading(true);
      setFetchError('');
      setWakingUp(false);
      const response = await axios.get(`${API_URL}/api/auth/lawyers`, { timeout: 45000 });
      setLawyers(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error('Error fetching lawyers:', error);
      setFetchError(
        error.response?.data?.message ||
          'Unable to reach the server right now. Check VITE_API_URL and make sure the backend is awake.'
      );
      setLawyers([]);
    } finally {
      window.clearTimeout(slowTimer);
      setWakingUp(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLawyers();
  }, [fetchLawyers]);

  const clearAllFilters = () => {
    setSearchName('');
    setSearchCity('');
    setDebouncedName('');
    setDebouncedCity('');
    setSelectedSpecialization('');
    setSortBy('recommended');
  };

  const hasActiveFilters = Boolean(
    debouncedName.trim() ||
      debouncedCity.trim() ||
      searchName.trim() ||
      searchCity.trim() ||
      (selectedSpecialization && selectedSpecialization !== 'All Specializations')
  );

  const filteredLawyers = useMemo(() => {
    const q = debouncedName.trim().toLowerCase();
    const cityQ = debouncedCity.trim().toLowerCase();

    const list = lawyers.filter((lawyer) => {
      const nameStr = (lawyer.name || '').toLowerCase();
      const specStr = (lawyer.specialization || '').toLowerCase();
      const bioStr = (lawyer.bio || '').toLowerCase();
      const matchesQuery = !q || nameStr.includes(q) || specStr.includes(q) || bioStr.includes(q);
      const matchesCity = !cityQ || (lawyer.city || '').toLowerCase().includes(cityQ);
      const matchesSpec =
        !selectedSpecialization ||
        selectedSpecialization === 'All Specializations' ||
        lawyer.specialization === selectedSpecialization;
      return matchesQuery && matchesCity && matchesSpec;
    });

    if (sortBy === 'experience') {
      return [...list].sort(
        (a, b) => parseExperienceYears(b.experience) - parseExperienceYears(a.experience)
      );
    }
    if (sortBy === 'name') {
      return [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }
    return list;
  }, [lawyers, debouncedName, debouncedCity, selectedSpecialization, sortBy]);

  const displayedLawyers = useMemo(
    () => filteredLawyers.slice(0, visibleCount),
    [filteredLawyers, visibleCount]
  );
  const hasMoreResults = visibleCount < filteredLawyers.length;

  useEffect(() => {
    const target = sentinelRef.current;
    if (!target || !hasMoreResults || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingMore) {
          setLoadingMore(true);
          window.setTimeout(() => {
            setVisibleCount((prev) => prev + PAGE_CHUNK_SIZE);
            setLoadingMore(false);
          }, 180);
        }
      },
      { rootMargin: '120px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [hasMoreResults, loadingMore]);

  return (
    <main className="lr-find-page">
      <div className="lr-find-shell">
        <header className="lr-find-hero">
          <div className="lr-find-eyebrow">
            <span className="lr-find-eyebrow-dot" aria-hidden="true" />
            <span>Bar-Verified Advocate Directory</span>
          </div>
          <h1 className="lr-find-title">Find the Right Lawyer for Your Case</h1>
          <p className="lr-find-subtitle">
            Browse verified legal specialists by practice area, experience, and city. View full
            credentials and start private encrypted consultations.
          </p>

          <div className="lr-find-quick-pills" role="group" aria-label="Quick specialty filters">
            {QUICK_PILLS.map((spec) => {
              const active =
                (spec === 'All Specializations' &&
                  (!selectedSpecialization || selectedSpecialization === 'All Specializations')) ||
                selectedSpecialization === spec;
              return (
                <button
                  key={spec}
                  type="button"
                  className={`lr-quick-pill ${active ? 'is-active' : ''}`}
                  onClick={() =>
                    setSelectedSpecialization(spec === 'All Specializations' ? '' : spec)
                  }
                >
                  {spec}
                </button>
              );
            })}
          </div>
        </header>

        <div className="lr-find-layout">
          <aside className="lr-find-sidebar" aria-label="Search filters">
            <div className="lr-sidebar-head">
              <h2 className="lr-sidebar-title">
                <SlidersHorizontal size={17} /> Filter Advocates
              </h2>
              {hasActiveFilters && (
                <button type="button" onClick={clearAllFilters} className="lr-reset-link">
                  Reset
                </button>
              )}
            </div>

            <div className="lr-filter-group">
              <label htmlFor="lr-filter-name">Lawyer Name or Keyword</label>
              <div className="lr-input-with-icon">
                <Search size={16} className="lr-input-icon" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  id="lr-filter-name"
                  data-shortcut-search="true"
                  type="text"
                  placeholder="Enter name or specialty... (Ctrl+K)"
                  value={searchName}
                  onChange={(e) => setSearchName(e.target.value)}
                  className="lr-find-input"
                />
              </div>
            </div>

            <div className="lr-filter-group">
              <label htmlFor="lr-filter-city">City</label>
              <div className="lr-input-with-icon">
                <MapPin size={16} className="lr-input-icon" aria-hidden="true" />
                <input
                  id="lr-filter-city"
                  type="text"
                  placeholder="e.g. Pune, Mumbai"
                  value={searchCity}
                  onChange={(e) => setSearchCity(e.target.value)}
                  className="lr-find-input"
                />
              </div>
            </div>

            <div className="lr-filter-group">
              <label htmlFor="lr-filter-spec">Specialization</label>
              <CustomSelect
                id="lr-filter-spec"
                name="specialization"
                value={selectedSpecialization || 'All Specializations'}
                options={SPECIALIZATIONS}
                onChange={(e) =>
                  setSelectedSpecialization(
                    e.target.value === 'All Specializations' ? '' : e.target.value
                  )
                }
                ariaLabel="Filter by specialization"
              />
            </div>

            <div className="lr-filter-group">
              <label htmlFor="lr-filter-sort">Sort Results</label>
              <CustomSelect
                id="lr-filter-sort"
                name="sortBy"
                value={sortBy}
                options={[
                  { value: 'recommended', label: 'Recommended' },
                  { value: 'experience', label: 'Most Experienced' },
                  { value: 'name', label: 'Name (A–Z)' }
                ]}
                onChange={(e) => setSortBy(e.target.value)}
                ariaLabel="Sort results"
              />
            </div>

            <button
              type="button"
              onClick={clearAllFilters}
              className="lr-clear-filters-btn lr-tap-target"
              disabled={!hasActiveFilters && sortBy === 'recommended'}
            >
              Clear all
            </button>
          </aside>

          <section className="lr-find-results" aria-label="Search results">
            <div className="lr-results-topbar">
              <h2 className="lr-results-count">
                <span className="lr-count-pill">{filteredLawyers.length}</span>
                <span>{filteredLawyers.length === 1 ? 'Lawyer Found' : 'Lawyers Found'}</span>
              </h2>
              {hasActiveFilters && (
                <button type="button" onClick={clearAllFilters} className="lr-reset-link lr-tap-target">
                  Clear all
                </button>
              )}
            </div>

            {hasActiveFilters && (
              <div className="lr-active-chips">
                {searchName.trim() && (
                  <span className="lr-active-chip">
                    Query: {searchName}
                    <button
                      type="button"
                      className="lr-chip-remove"
                      onClick={() => {
                        setSearchName('');
                        setDebouncedName('');
                      }}
                      aria-label="Remove query filter"
                    >
                      <X size={13} />
                    </button>
                  </span>
                )}
                {searchCity.trim() && (
                  <span className="lr-active-chip">
                    City: {searchCity}
                    <button
                      type="button"
                      className="lr-chip-remove"
                      onClick={() => {
                        setSearchCity('');
                        setDebouncedCity('');
                      }}
                      aria-label="Remove city filter"
                    >
                      <X size={13} />
                    </button>
                  </span>
                )}
                {selectedSpecialization && selectedSpecialization !== 'All Specializations' && (
                  <span className="lr-active-chip">
                    {selectedSpecialization}
                    <button
                      type="button"
                      className="lr-chip-remove"
                      onClick={() => setSelectedSpecialization('')}
                      aria-label="Remove specialization filter"
                    >
                      <X size={13} />
                    </button>
                  </span>
                )}
              </div>
            )}

            {loading ? (
              <>
                {wakingUp && (
                  <p className="lr-waking-note" role="status" style={{ margin: '0 0 12px', fontSize: '13.5px', color: '#55605a' }}>
                    Waking up the LegalReach server — this can take ~40s on first visit...
                  </p>
                )}
                <LawyerCardSkeleton count={6} />
              </>
            ) : fetchError ? (
              <div className="lr-find-empty" role="alert">
                <div className="lr-empty-icon-circle" style={{ background: '#fee2e2', color: '#b91c1c' }}>
                  <Scale size={24} />
                </div>
                <h3>Could not load directory</h3>
                <p>{fetchError}</p>
                <div className="lr-empty-actions">
                  <button type="button" onClick={fetchLawyers} className="lr-empty-btn-primary">
                    <RotateCw size={15} /> Retry
                  </button>
                </div>
              </div>
            ) : filteredLawyers.length === 0 ? (
              <div className="lr-find-empty">
                <div className="lr-empty-icon-circle">
                  <Scale size={24} />
                </div>
                <h3>
                  {lawyers.length === 0
                    ? 'No verified advocates listed yet'
                    : 'No advocates match your filters'}
                </h3>
                <p>
                  {lawyers.length === 0
                    ? 'Approved advocates appear here after Admin verification. You can apply as a lawyer or check back shortly.'
                    : 'Try clearing a filter, broadening your city, or switching to All Specializations.'}
                </p>
                <div className="lr-empty-actions">
                  {searchCity.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchCity('');
                        setDebouncedCity('');
                      }}
                      className="lr-empty-btn-primary lr-tap-target"
                    >
                      Show all cities instead
                    </button>
                  )}
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="lr-empty-btn-primary lr-tap-target"
                    >
                      Clear all
                    </button>
                  )}
                  <Link to="/lawyer-register" className="lr-empty-btn-secondary lr-tap-target">
                    Register as an Advocate
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="lr-results-grid">
                  {displayedLawyers.map((lawyer) => {
                  const avatarSrc = lawyer.profilePic || lawyer.profileImage || '';
                  const initial = (lawyer.name || 'L').trim().charAt(0).toUpperCase();
                  const expLabel =
                    lawyer.experience !== undefined &&
                    lawyer.experience !== null &&
                    String(lawyer.experience).trim()
                      ? `${lawyer.experience}${
                          String(lawyer.experience).toLowerCase().includes('year') ? '' : ' years'
                        }`
                      : 'Not specified';

                  return (
                    <article key={lawyer._id} className="lr-advocate-card">
                      <div className="lr-advocate-head">
                        <div className="lr-advocate-avatar">
                          {avatarSrc ? <img src={avatarSrc} alt={lawyer.name} /> : initial}
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <h3 className="lr-advocate-name">{lawyer.name}</h3>
                          <div className="lr-advocate-badges">
                            <span className="lr-spec-badge">
                              {lawyer.specialization || 'General Practice'}
                            </span>
                            <span className="lr-bar-verified-badge">
                              <ShieldCheck size={12} /> Verified
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="lr-advocate-details">
                        {lawyer.city && (
                          <div className="lr-advocate-detail-row">
                            <MapPin size={14} aria-hidden="true" />
                            <span>
                              <strong>Location:</strong> {lawyer.city}
                            </span>
                          </div>
                        )}
                        <div className="lr-advocate-detail-row">
                          <Briefcase size={14} aria-hidden="true" />
                          <span>
                            <strong>Experience:</strong> {expLabel}
                          </span>
                        </div>
                        {lawyer.barCouncilRegNumber && (
                          <div className="lr-advocate-detail-row">
                            <Award size={14} aria-hidden="true" />
                            <span>
                              <strong>Bar Council:</strong> {lawyer.barCouncilRegNumber}
                            </span>
                          </div>
                        )}
                        {lawyer.phone && (
                          <div className="lr-advocate-detail-row">
                            <Phone size={14} aria-hidden="true" />
                            <span>
                              <strong>Contact:</strong> {lawyer.phone}
                            </span>
                          </div>
                        )}
                      </div>

                      <p className="lr-advocate-bio">
                        {lawyer.bio
                          ? lawyer.bio
                          : 'Available for confidential consultation, case document review, and live WebRTC sessions.'}
                      </p>

                      <Link to={`/lawyer/${lawyer._id}`} className="lr-advocate-cta lr-tap-target">
                        View Full Profile <ArrowRight size={15} />
                      </Link>
                    </article>
                  );
                })}
                </div>
                {hasMoreResults && (
                  <div ref={sentinelRef} className="lr-find-loading-row" role="status">
                    {loadingMore ? (
                      <span>Loading more advocates...</span>
                    ) : (
                      <button
                        type="button"
                        className="lr-empty-btn-secondary lr-tap-target"
                        onClick={() => setVisibleCount((prev) => prev + PAGE_CHUNK_SIZE)}
                      >
                        Load more ({filteredLawyers.length - displayedLawyers.length} remaining)
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </main>
  );
};

export default FindLawyers;
