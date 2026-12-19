import React from 'react';

/**
 * Ascent stair-stepping squares loader (.ld-stairs) matching LegalReach theme tokens.
 * @param {Object} props
 * @param {'xs'|'sm'|'md'|'lg'} [props.size='md'] - Square size scale ('lg' is exact 12px/.ld-stairs spec).
 * @param {string} [props.label] - Optional visible status label rendered beside or below the squares.
 * @param {string} [props.srLabel='Loading'] - Screen-reader label used when no visible label is given.
 * @param {'row'|'column'} [props.direction='row'] - Layout direction for loader + label.
 * @param {string} [props.color] - Foreground color for the squares (defaults to currentColor).
 * @param {boolean} [props.decorative=false] - Hide from assistive tech when used inside a labeled button.
 * @param {string} [props.className=''] - Additional wrapper class names.
 * @param {Object} [props.style] - Optional inline styles on wrapper.
 */
const StairsLoader = ({
  size = 'md',
  label = '',
  srLabel = 'Loading',
  direction = 'row',
  color = '',
  decorative = false,
  className = '',
  style = {}
}) => {
  const sizeClass =
    size === 'xs'
      ? 'ld-stairs is-xs'
      : size === 'sm'
        ? 'ld-stairs is-sm'
        : size === 'md'
          ? 'ld-stairs is-md'
          : 'ld-stairs';

  const mergedStyle = color ? { '--stairs-ink': color, color, ...style } : style;

  return (
    <div
      className={`lr-stairs-wrap is-${direction} ${className}`.trim()}
      role={decorative ? undefined : 'status'}
      aria-live={decorative ? undefined : 'polite'}
      aria-hidden={decorative ? 'true' : undefined}
      aria-label={decorative ? undefined : label || srLabel}
      style={mergedStyle}
    >
      <div className={sizeClass} aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      {label ? (
        <span className="lr-stairs-label">{label}</span>
      ) : (
        !decorative && <span className="lr-sr-only">{srLabel}</span>
      )}
    </div>
  );
};

export default StairsLoader;
