import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Registers every GSAP/ScrollTrigger animation used on the public landing page.
 * Scoped to `rootRef` and reverted on unmount so route changes never leak triggers.
 */
export const useLandingScrollAnimations = (rootRef) => {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const ctx = gsap.context(() => {}, root);

    if (prefersReducedMotion()) {
      gsap.set('[data-reveal]', { opacity: 1, y: 0 });
      return () => ctx.revert();
    }

    const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
    intro
      .from('[data-hero-line]', { yPercent: 110, duration: 1.1, stagger: 0.08 })
      .from('[data-hero-fade]', { opacity: 0, y: 18, duration: 0.8, stagger: 0.1 }, '-=0.6')
      .from('[data-hero-panel]', { opacity: 0, y: 40, rotate: 1.5, duration: 1 }, '-=0.7');

    gsap.to('[data-hero-panel-inner]', {
      yPercent: -8,
      ease: 'none',
      scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true }
    });

    gsap.utils.toArray('[data-reveal]').forEach((el) => {
      gsap.fromTo(
        el,
        { opacity: 0, y: 32 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true }
        }
      );
    });

    gsap.utils.toArray('[data-reveal-group]').forEach((group) => {
      gsap.fromTo(
        group.children,
        { opacity: 0, y: 36 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          stagger: 0.09,
          ease: 'power3.out',
          scrollTrigger: { trigger: group, start: 'top 85%', once: true }
        }
      );
    });

    const marquee = root.querySelector('[data-marquee]');
    if (marquee) {
      gsap.to(marquee, { xPercent: -50, ease: 'none', scrollTrigger: { trigger: marquee, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
    }

    const pinned = root.querySelector('[data-pinned]');
    if (pinned) {
      const steps = gsap.utils.toArray('[data-pin-step]', pinned);
      const rule = pinned.querySelector('[data-pin-rule-fill]');
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: pinned,
          start: 'top top',
          end: () => `+=${window.innerHeight * 1.6}`,
          pin: true,
          scrub: 0.5,
          anticipatePin: 1
        }
      });
      steps.forEach((step, i) => {
        tl.to(step, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' }, i);
        if (i > 0) tl.to(steps[i - 1], { opacity: 0.25, duration: 0.6 }, i);
      });
      if (rule) tl.fromTo(rule, { scaleY: 0 }, { scaleY: 1, duration: steps.length }, 0);
      gsap.set(steps.slice(1), { opacity: 0.25, y: 16 });
    }

    const progress = root.querySelector('[data-scroll-progress]');
    if (progress) {
      gsap.fromTo(
        progress,
        { scaleX: 0 },
        { scaleX: 1, ease: 'none', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.3 } }
      );
    }

    return () => ctx.revert();
  }, [rootRef]);
};
