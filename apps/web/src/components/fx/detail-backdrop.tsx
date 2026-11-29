'use client';

import { useEffect, useRef } from 'react';

/**
 * Cinematic backdrop behind a title's detail header: the TMDB backdrop
 * image drifting slower than the page on scroll (parallax), fading into
 * the page background. Absolutely positioned — the parent must be
 * `relative`.
 */
export function DetailBackdrop({ src }: { src: string | null }) {
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, 800);
        img.style.transform = `translate3d(0, ${y * 0.35}px, 0) scale(${1.08 + y / 4000})`;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  if (!src) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[75vh] min-h-[480px] overflow-hidden [mask-image:linear-gradient(to_bottom,#000_45%,transparent_100%)]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt=""
        className="h-full w-full animate-fade-in object-cover opacity-50 will-change-transform"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-neutral-950/30 to-neutral-950/70" />
      <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/80 via-transparent to-neutral-950/60" />
    </div>
  );
}
