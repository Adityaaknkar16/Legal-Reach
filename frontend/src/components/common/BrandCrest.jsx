import React, { useState } from 'react';
import { Scale } from 'lucide-react';

/**
 * Circular clipped LegalReach Lady Justice emblem with automatic fallback
 * if the static image in `/public/legalreach-icon.png` is not present.
 *
 * @param {Object} props
 * @param {number} [props.size=36]
 * @param {'lr' | 'scale'} [props.fallback='lr']
 * @param {string} [props.className='']
 * @param {string} [props.alt='']
 * @param {boolean} [props.decorative=true]
 */
const BrandCrest = ({
  size = 36,
  fallback = 'lr',
  className = '',
  alt = '',
  decorative = true
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <span
      className={`lr-brand-crest ${imgFailed ? 'is-fallback' : ''} ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden={decorative ? 'true' : undefined}
    >
      {imgFailed ? (
        fallback === 'scale' ? (
          <Scale size={Math.max(14, Math.round(size * 0.5))} aria-hidden="true" />
        ) : (
          <span
            className="lr-brand-crest-text"
            style={{ fontSize: `${Math.max(10, Math.round(size * 0.38))}px` }}
          >
            LR
          </span>
        )
      ) : (
        <img
          src="/legalreach-icon.png"
          alt={decorative ? '' : alt}
          width={size}
          height={size}
          decoding="async"
          className="lr-brand-crest-img"
          onError={() => setImgFailed(true)}
        />
      )}
    </span>
  );
};

export default BrandCrest;
