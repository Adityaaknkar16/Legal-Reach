import React, { useEffect, useRef, useState } from 'react';
import { FileText, Download, X } from 'lucide-react';
import StairsLoader from '../common/StairsLoader';
import { decryptFileFromE2EE } from '../../utils/cryptoUtils';

/**
 * 3-tile attachment gallery bubble with +N overflow indicator, client-side E2EE decryption, and accessible lightbox dialog.
 * @param {Object} props
 * @param {string} [props.caption] - Optional caption above attachments.
 * @param {Array<{ url: string, name?: string, mimeType?: string, e2eeKey?: string }>} props.attachments - File attachments.
 */
const AttachmentGrid = ({ caption = 'Here are the documents:', attachments = [] }) => {
  const dialogRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [decryptedUrls, setDecryptedUrls] = useState({});

  useEffect(() => {
    let cancelled = false;
    const encryptedItems = attachments
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => Boolean(item?.e2eeKey && item?.url));

    if (encryptedItems.length === 0) return undefined;

    Promise.all(
      encryptedItems.map(async ({ item, idx }) => {
        try {
          const resolved = await decryptFileFromE2EE(item.url, item.e2eeKey, item.mimeType || 'application/octet-stream');
          return [idx, resolved];
        } catch {
          return [idx, null];
        }
      })
    ).then((pairs) => {
      if (cancelled) return;
      const next = {};
      pairs.forEach(([idx, val]) => {
        if (val) next[idx] = val;
      });
      if (Object.keys(next).length > 0) {
        setDecryptedUrls((prev) => ({ ...prev, ...next }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [attachments]);

  const getDisplayUrl = (item, idx) => decryptedUrls[idx] || (item?.e2eeKey ? '' : item?.url || '');

  const visible = attachments.slice(0, 3);
  const extraCount = attachments.length > 3 ? attachments.length - 3 : 0;

  const openAttachment = async (item, idx) => {
    const isImage = item.mimeType?.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(item.name || item.url);
    if (isImage || (idx === 2 && extraCount > 0)) {
      setActiveIndex(idx);
      dialogRef.current?.showModal();
      return;
    }

    const currentUrl = getDisplayUrl(item, idx);
    if (currentUrl) {
      window.open(currentUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (item.e2eeKey && item.url) {
      try {
        const decryptedUrl = await decryptFileFromE2EE(item.url, item.e2eeKey, item.mimeType || 'application/octet-stream');
        setDecryptedUrls((prev) => ({ ...prev, [idx]: decryptedUrl }));
        if (decryptedUrl) {
          window.open(decryptedUrl, '_blank', 'noopener,noreferrer');
        }
      } catch {
        window.open(item.url, '_blank', 'noopener,noreferrer');
      }
    }
  };

  const activeItem = attachments[activeIndex];
  const activeUrl = activeItem ? getDisplayUrl(activeItem, activeIndex) || activeItem.url : '';
  const isActiveImage = activeItem && (activeItem.mimeType?.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(activeItem.name || activeItem.url));

  return (
    <div className="lr-attach-card">
      {caption && <div style={{ fontSize: '13.5px', fontWeight: 500 }}>{caption}</div>}

      <div className="lr-attach-grid">
        {visible.map((item, idx) => {
          const isImg = item.mimeType?.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(item.name || item.url);
          const showMore = idx === 2 && extraCount > 0;
          const tileUrl = getDisplayUrl(item, idx);

          return (
            <button
              key={idx}
              type="button"
              className="lr-attach-tile"
              onClick={() => openAttachment(item, idx)}
              aria-label={showMore ? `View ${extraCount + 1} more attachments` : `Open ${item.name || 'attachment'}`}
            >
              {isImg && tileUrl ? (
                <img src={tileUrl} alt={item.name || 'Attachment'} />
              ) : isImg ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '6px' }}>
                  <StairsLoader size="sm" direction="column" color="var(--lr-green, #8c1d1e)" label="Decrypting..." />
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', padding: '6px' }}>
                  <FileText size={22} />
                  <span style={{ fontSize: '10px', maxWidth: '64px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.name || 'Document'}
                  </span>
                </div>
              )}

              {showMore && <span className="lr-attach-overlay">+{extraCount}</span>}
            </button>
          );
        })}
      </div>

      <dialog
        ref={dialogRef}
        className="lr-lightbox-dialog"
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current.close();
        }}
      >
        {activeItem && (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '680px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
              <strong style={{ fontSize: '14px' }}>{activeItem.name || 'Attachment Preview'}</strong>
              <div style={{ display: 'flex', gap: '8px' }}>
                <a
                  href={activeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={activeItem.name}
                  className="lr-header-icon-btn"
                  aria-label="Download attachment"
                >
                  <Download size={16} />
                </a>
                <button
                  type="button"
                  className="lr-header-icon-btn"
                  onClick={() => dialogRef.current?.close()}
                  aria-label="Close preview"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {isActiveImage && activeUrl ? (
              <img src={activeUrl} alt={activeItem.name || 'Preview'} style={{ maxHeight: '62vh', objectFit: 'contain', borderRadius: '12px' }} />
            ) : (
              <div style={{ padding: '32px', textAlign: 'center', background: 'var(--lr-mint-tint)', borderRadius: '12px' }}>
                <FileText size={40} style={{ marginBottom: '8px' }} />
                <div>{activeItem.name}</div>
              </div>
            )}

            {attachments.length > 1 && (
              <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingTop: '4px' }}>
                {attachments.map((att, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setActiveIndex(i)}
                    className={`lr-demo-toggle ${i === activeIndex ? 'active' : ''}`}
                  >
                    {att.name || `File ${i + 1}`}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
};

export default AttachmentGrid;
