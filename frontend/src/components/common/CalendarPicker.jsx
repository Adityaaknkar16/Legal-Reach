import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import './CalendarPicker.css';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

const toLocalIso = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const parseLocalIso = (iso) => {
  if (!iso || typeof iso !== 'string') return null;
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
};

const formatDisplayDate = (iso) => {
  const dt = parseLocalIso(iso);
  if (!dt) return '';
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

/**
 * LegalReach-themed interactive calendar date picker outputting YYYY-MM-DD strings.
 */
const CalendarPicker = ({ id, value, onChange, minDate }) => {
  const todayIso = useMemo(() => toLocalIso(new Date()), []);
  const minIso = minDate || todayIso;

  const initialAnchor = parseLocalIso(value) || parseLocalIso(minIso) || new Date();
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(initialAnchor.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialAnchor.getMonth());
  const wrapRef = useRef(null);

  const toggleOpen = () => {
    if (!open) {
      const parsed = parseLocalIso(value);
      if (parsed) {
        setViewYear(parsed.getFullYear());
        setViewMonth(parsed.getMonth());
      }
    }
    setOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const minParsed = parseLocalIso(minIso);
  const canGoPrev =
    !minParsed ||
    viewYear > minParsed.getFullYear() ||
    (viewYear === minParsed.getFullYear() && viewMonth > minParsed.getMonth());

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

    const list = [];
    for (let i = 0; i < totalCells; i += 1) {
      const cellDate = new Date(viewYear, viewMonth, 1 - startWeekday + i);
      const iso = toLocalIso(cellDate);
      list.push({
        iso,
        day: cellDate.getDate(),
        isOutside: cellDate.getMonth() !== viewMonth,
        isDisabled: iso < minIso,
        isToday: iso === todayIso,
        isSelected: iso === value
      });
    }
    return list;
  }, [viewYear, viewMonth, minIso, todayIso, value]);

  const selectDateAndClose = (iso) => {
    if (iso && iso < minIso) return;
    onChange?.(iso);
    setOpen(false);
  };

  const tomorrowIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toLocalIso(d);
  }, []);

  const displayLabel = formatDisplayDate(value);

  return (
    <div ref={wrapRef} className="lr-cal-wrap">
      <button
        id={id}
        type="button"
        className={`lr-cal-trigger ${open ? 'is-open' : ''}`}
        onClick={toggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className={displayLabel ? '' : 'lr-cal-trigger-placeholder'}>
          {displayLabel || 'Choose consultation date'}
        </span>
        <Calendar size={17} color="#55605a" aria-hidden="true" />
      </button>

      {open && (
        <div className="lr-cal-popover" role="dialog" aria-label="Choose appointment date">
          <div className="lr-cal-header">
            <span className="lr-cal-month-title">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <div className="lr-cal-nav-group">
              <button
                type="button"
                className="lr-cal-nav-btn"
                onClick={handlePrevMonth}
                disabled={!canGoPrev}
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                className="lr-cal-nav-btn"
                onClick={handleNextMonth}
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="lr-cal-weekdays" aria-hidden="true">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className="lr-cal-weekday">
                {wd}
              </span>
            ))}
          </div>

          <div className="lr-cal-grid">
            {cells.map((cell) => (
              <button
                key={cell.iso}
                type="button"
                disabled={cell.isDisabled}
                onClick={() => selectDateAndClose(cell.iso)}
                aria-label={formatDisplayDate(cell.iso)}
                aria-pressed={cell.isSelected}
                className={[
                  'lr-cal-day',
                  cell.isOutside ? 'is-outside' : '',
                  cell.isToday ? 'is-today' : '',
                  cell.isSelected ? 'is-selected' : ''
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {cell.day}
              </button>
            ))}
          </div>

          <div className="lr-cal-footer">
            <button
              type="button"
              className="lr-cal-foot-btn"
              onClick={() => selectDateAndClose('')}
            >
              Clear
            </button>
            <div style={{ display: 'flex', gap: '6px' }}>
              {tomorrowIso >= minIso && (
                <button
                  type="button"
                  className="lr-cal-foot-btn"
                  onClick={() => selectDateAndClose(tomorrowIso)}
                >
                  Tomorrow
                </button>
              )}
              {todayIso >= minIso && (
                <button
                  type="button"
                  className="lr-cal-foot-btn is-accent"
                  onClick={() => selectDateAndClose(todayIso)}
                >
                  Today
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarPicker;
