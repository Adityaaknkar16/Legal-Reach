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
import { LawyerCardSkeleton, StairsLoader } from '../components/Skeleton';
import CustomSelect from '../components/common/CustomSelect';
import { API_URL } from '../config/env';
import './FindLawyers.css';

const SPECIALIZATIONS = [
  'All Practice Areas',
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
  'All Practice Areas',
  'Criminal Defense',
  'Family Law',
  'Corporate Law',
  'Property Law',
  'Civil Litigation'
];

const EXPERIENCE_LEVELS = [
  { value: 'all', label: 'All Experience' },
  { value: '1', label: '1+ Years' },
  { value: '5', label: '5+ Years' },
  { value: '10', label: '10+ Years' }
];

const AVAILABILITY_OPTIONS = [
  { value: 'all', label: 'All Availability' },
  { value: 'consult-ready', label: 'Chat & Video Ready' },
  { value: 'chambers', label: 'In-Person Chambers Listed' }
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
  const [experienceFilter, setExperienceFilter] = useState(
    () => searchParams.get('exp') || 'all'
  );
  const [availabilityFilter, setAvailabilityFilter] = useState(
    () => searchParams.get('availability') || 'all'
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
    if (selectedSpecialization && selectedSpecialization !== 'All Practice Areas' && selectedSpecialization !== 'All Specializations') {
      next.set('specialization', selectedSpecialization);
    }
    if (experienceFilter && experienceFilter !== 'all') {
      next.set('exp', experienceFilter);
    }
    if (availabilityFilter && availabilityFilter !== 'all') {
      next.set('availability', availabilityFilter);
    }
    if (sortBy && sortBy !== 'recommended') {
      next.set('sort', sortBy);
    }
    setSearchParams(next, { replace: true });
    setVisibleCount(PAGE_CHUNK_SIZE);
  }, [debouncedName, debouncedCity, selectedSpecialization, experienceFilter, availabilityFilter, sortBy, setSearchParams]);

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
    setExperienceFilter('all');
    setAvailabilityFilter('all');
    setSortBy('recommended');
  };

  const hasActiveFilters = Boolean(
    debouncedName.trim() ||
      debouncedCity.trim() ||
      searchName.trim() ||
      searchCity.trim() ||
      experienceFilter !== 'all' ||
      availabilityFilter !== 'all' ||
      (selectedSpecialization &&
        selectedSpecialization !== 'All Practice Areas' &&
        selectedSpecialization !== 'All Specializations')
  );

  const filteredLawyers = useMemo(() => {
    const q = debouncedName.trim().toLowerCase();
    const cityQ = debouncedCity.trim().toLowerCase();
    const minExp = experienceFilter !== 'all' ? parseInt(experienceFilter, 10) : 0;

    const list = lawyers.filter((lawyer) => {
      const nameStr = (lawyer.name || '').toLowerCase();
      const specStr = (lawyer.specialization || '').toLowerCase();
      const bioStr = (lawyer.bio || '').toLowerCase();
      const matchesQuery = !q || nameStr.includes(q) || specStr.includes(q) || bioStr.includes(q);
      const matchesCity = !cityQ || (lawyer.city || '').toLowerCase().includes(cityQ);
      const matchesSpec =
        !selectedSpecialization ||
        selectedSpecialization === 'All Practice Areas' ||
        selectedSpecialization === 'All Specializations' ||
        lawyer.specialization === selectedSpecialization;
      const matchesExp = !minExp || parseExperienceYears(lawyer.experience) >= minExp;
      const matchesAvailability =
        availabilityFilter === 'all' ||
        availabilityFilter === 'consult-ready' ||
        (availabilityFilter === 'chambers' && Boolean(lawyer.officeAddress || lawyer.city));
      return matchesQuery && matchesCity && matchesSpec && matchesExp && matchesAvailability;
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
  }, [
    lawyers,
    debouncedName,
    debouncedCity,
    selectedSpecialization,
    experienceFilter,
    availabilityFilter,
    sortBy
  ]);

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
          <h1 className="lr-find-title">Find verified legal counsel.</h1>
          <p className="lr-find-subtitle">
            Filter by practice area, experience, and availability to connect with the right specialist
            for your matter.
          </p>

          <div className="lr-find-quick-pills" role="group" aria-label="Quick specialty filters">
            {QUICK_PILLS.map((spec) => {
              const active =
                (spec === 'All Practice Areas' &&
                  (!selectedSpecialization ||
                    selectedSpecialization === 'All Practice Areas' ||
                    selectedSpecialization === 'All Specializations')) ||
                selectedSpecialization === spec;
              return (
                <button
                  key={spec}
                  type="button"
                  className={`lr-quick-pill ${active ? 'is-active' : ''}`}
                  onClick={() =>
                    setSelectedSpecialization(spec === 'All Practice Areas' ? '' : spec)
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
              <label htmlFor="lr-filter-name">Search</label>
              <div className="lr-input-with-icon">
                <Search size={16} className="lr-input-icon" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  id="lr-filter-name"
                  data-shortcut-search="true"
                  type="text"
                  placeholder="Search by name, practice area, or keyword..."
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
              <label htmlFor="lr-filter-spec">Practice Area</label>
              <CustomSelect
                id="lr-filter-spec"
                name="specialization"
                value={selectedSpecialization || 'All Practice Areas'}
                options={SPECIALIZATIONS}
                onChange={(e) =>
                  setSelectedSpecialization(
                    e.target.value === 'All Practice Areas' ? '' : e.target.value
                  )
                }
                ariaLabel="Filter by practice area"
              />
            </div>

            <div className="lr-filter-group">
              <label htmlFor="lr-filter-exp">Experience Level</label>
              <CustomSelect
                id="lr-filter-exp"
                name="experienceFilter"
                value={experienceFilter}
                options={EXPERIENCE_LEVELS}
                onChange={(e) => setExperienceFilter(e.target.value)}
                ariaLabel="Filter by experience level"
              />
            </div>

            <div className="lr-filter-group">
              <label htmlFor="lr-filter-availability">Availability</label>
              <CustomSelect
                id="lr-filter-availability"
                name="availabilityFilter"
                value={availabilityFilter}
                options={AVAILABILITY_OPTIONS}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                ariaLabel="Filter by availability"
              />
            </div>

            <div className="lr-filter-group">
              <label htmlFor="lr-filter-sort">Sort by</label>
              <CustomSelect
                id="lr-filter-sort"
                name="sortBy"
                value={sortBy}
                options={[
                  { value: 'recommended', label: 'Sort by: Recommended' },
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
              className="btn fx-97 is-ink is-block is-sm"
              disabled={!hasActiveFilters && sortBy === 'recommended'}
            >
              <span className="btn-label">Clear all</span>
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
                {selectedSpecialization &&
                  selectedSpecialization !== 'All Practice Areas' &&
                  selectedSpecialization !== 'All Specializations' && (
                  <span className="lr-active-chip">
                    {selectedSpecialization}
                    <button
                      type="button"
                      className="lr-chip-remove"
                      onClick={() => setSelectedSpecialization('')}
                      aria-label="Remove practice area filter"
                    >
                      <X size={13} />
                    </button>
                  </span>
                )}
                {experienceFilter !== 'all' && (
                  <span className="lr-active-chip">
                    {experienceFilter}+ Years
                    <button
                      type="button"
                      className="lr-chip-remove"
                      onClick={() => setExperienceFilter('all')}
                      aria-label="Remove experience filter"
                    >
                      <X size={13} />
                    </button>
                  </span>
                )}
                {availabilityFilter !== 'all' && (
                  <span className="lr-active-chip">
                    {availabilityFilter === 'chambers' ? 'In-Person Chambers' : 'Chat & Video Ready'}
                    <button
                      type="button"
                      className="lr-chip-remove"
                      onClick={() => setAvailabilityFilter('all')}
                      aria-label="Remove availability filter"
                    >
                      <X size={13} />
                    </button>
                  </span>
                )}
              </div>
            )}

            {loading ? (
              <>
                <div className="lr-loading-banner" role="status">
                  <StairsLoader
                    size="md"
                    color="#8c1d1e"
                    label={
                      wakingUp
                        ? 'Waking up the LegalReach server — this can take ~40s on first visit...'
                        : 'Loading verified advocates...'
                    }
                  />
                </div>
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
                  <button type="button" onClick={fetchLawyers} className="btn fx-97 is-solid">
                    <span className="btn-label">
                      <RotateCw size={15} /> Retry
                    </span>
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
                    : 'No lawyers matched your current filters'}
                </h3>
                <p>
                  {lawyers.length === 0
                    ? 'Approved advocates appear here after Admin verification. You can apply as a lawyer or check back shortly.'
                    : 'No lawyers matched your current filters. Try broadening your search or ask our AI Legal Assistant to help clarify which specialty you need.'}
                </p>
                <div className="lr-empty-actions">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="lr-empty-btn-primary lr-tap-target"
                    >
                      Clear all
                    </button>
                  )}
                  <Link to="/assistant" className="lr-empty-btn-secondary lr-tap-target">
                    Ask AI Legal Assistant
                  </Link>
                  <Link to="/lawyer-register" className="lr-empty-btn-secondary lr-tap-target">
                    Join as a Lawyer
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
                              <ShieldCheck size={12} /> Verified Profile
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
                          : 'Available for confidential consultation, case document review, and live voice or video calls.'}
                      </p>

                      <div className="lr-advocate-card-actions">
                        <Link to={`/lawyer/${lawyer._id}`} className="btn fx-97 is-ink is-sm">
                          <span className="btn-label">View Profile</span>
                        </Link>
                        <Link
                          to={`/lawyer/${lawyer._id}#request-consultation`}
                          className="btn fx-97 is-solid is-sm"
                        >
                          <span className="btn-label">
                            Request Consultation <ArrowRight size={14} />
                          </span>
                        </Link>
                      </div>
                    </article>
                  );
                })}
                </div>
                {hasMoreResults && (
                  <div ref={sentinelRef} className="lr-find-loading-row" role="status">
                    {loadingMore ? (
                      <StairsLoader size="sm" color="#8c1d1e" label="Loading more advocates..." />
                    ) : (
                      <button
                        type="button"
                        className="btn fx-97 is-ink is-sm"
                        onClick={() => setVisibleCount((prev) => prev + PAGE_CHUNK_SIZE)}
                      >
                        <span className="btn-label">
                          Load more ({filteredLawyers.length - displayedLawyers.length} remaining)
                        </span>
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
