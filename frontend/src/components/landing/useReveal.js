import { useEffect, useRef, useState } from 'react';

export function useReveal() {
  const ref = useRef(null);
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return undefined;

    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setStatus('visible');
      return undefined;
    }

    setStatus('waiting');
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setStatus('visible');
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const revealClass =
    status === 'waiting' ? 'lp-reveal is-waiting' : status === 'visible' ? 'lp-reveal is-visible' : 'lp-reveal';

  return { ref, revealClass };
}
