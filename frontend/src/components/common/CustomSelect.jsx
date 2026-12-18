import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import './CustomSelect.css';

const normalizeOptions = (options = []) =>
  options.map((opt) =>
    typeof opt === 'string' || typeof opt === 'number'
      ? { value: String(opt), label: String(opt) }
      : { value: String(opt.value ?? ''), label: String(opt.label ?? opt.value ?? '') }
  );

const CustomSelect = ({
  id,
  name,
  value = '',
  onChange,
  options = [],
  placeholder = 'Select an option',
  className = '',
  icon = null,
  disabled = false,
  required = false,
  ariaLabel
}) => {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const wrapRef = useRef(null);
  const listRef = useRef(null);
  const generatedId = useId();
  const triggerId = id || `lr-select-${generatedId}`;
  const listboxId = `${triggerId}-listbox`;

  const normalized = useMemo(() => normalizeOptions(options), [options]);
  const currentValue = value === null || value === undefined ? '' : String(value);
  const selectedIndex = normalized.findIndex((o) => o.value === currentValue);
  const selectedOption = selectedIndex >= 0 ? normalized[selectedIndex] : null;

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const item = listRef.current.children[highlightedIndex];
    if (item && typeof item.scrollIntoView === 'function') {
      item.scrollIntoView({ block: 'nearest' });
    }
  }, [open, highlightedIndex]);

  const commitValue = (opt) => {
    if (disabled) return;
    setOpen(false);
    if (onChange) {
      onChange({
        target: {
          name: name || '',
          id: triggerId,
          value: opt.value
        }
      });
    }
  };

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      }
      return next;
    });
  };

  const handleKeyDown = (e) => {
    if (disabled) return;

    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setOpen(true);
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      }
      return;
    }

    if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % Math.max(normalized.length, 1));
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        (prev - 1 + Math.max(normalized.length, 1)) % Math.max(normalized.length, 1)
      );
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      setHighlightedIndex(0);
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      setHighlightedIndex(Math.max(normalized.length - 1, 0));
      return;
    }

    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const targetOption = normalized[highlightedIndex];
      if (targetOption) commitValue(targetOption);
    }
  };

  return (
    <div ref={wrapRef} className={`lr-select-wrap ${className}`.trim()}>
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          className="lr-select-native-proxy"
          value={currentValue}
          onChange={() => {}}
          required
        />
      )}

      <button
        id={triggerId}
        type="button"
        disabled={disabled}
        className={`lr-select-trigger ${icon ? 'has-icon' : ''} ${open ? 'is-open' : ''}`.trim()}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={toggleOpen}
        onKeyDown={handleKeyDown}
      >
        {icon && (
          <span className="lr-select-left-icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <span className={`lr-select-trigger-text ${selectedOption ? '' : 'is-placeholder'}`.trim()}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className="lr-select-chevron" aria-hidden="true">
          <ChevronDown size={16} />
        </span>
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-labelledby={triggerId}
          className="lr-select-menu"
        >
          {normalized.map((opt, idx) => {
            const isSelected = opt.value === currentValue;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li
                key={`${opt.value}-${idx}`}
                role="option"
                aria-selected={isSelected}
                className={`lr-select-option ${isSelected ? 'is-selected' : ''} ${
                  isHighlighted ? 'is-highlighted' : ''
                }`.trim()}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  commitValue(opt);
                }}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <span className="lr-select-check" aria-hidden="true">
                    <Check size={14} strokeWidth={2.4} />
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default CustomSelect;
