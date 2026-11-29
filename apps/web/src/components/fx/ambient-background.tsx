'use client';

import { useEffect, useState } from 'react';

/**
 * Site-wide atmosphere: slow-drifting blurred color blobs ("aurora"), a
 * film-grain overlay, and a thin scroll-progress bar at the very top.
 * Everything is pointer-events: none and sits behind/above content
 * without affecting layout.
 */
export function AmbientBackground() {
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -left-40 -top-40 h-[36rem] w-[36rem] rounded-full bg-red-700/20 blur-[120px] animate-float" />
        <div
          className="absolute -right-48 top-1/3 h-[32rem] w-[32rem] rounded-full bg-amber-600/10 blur-[120px] animate-float"
          style={{ animationDelay: '-2s', animationDuration: '9s' }}
        />
        <div
          className="absolute bottom-[-12rem] left-1/3 h-[30rem] w-[30rem] rounded-full bg-rose-800/15 blur-[120px] animate-float"
          style={{ animationDelay: '-4s', animationDuration: '11s' }}
        />
      </div>
      <div aria-hidden className="grain" />
      <ScrollProgress />
    </>
  );
}

function ScrollProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const max =
          document.documentElement.scrollHeight - window.innerHeight;
        setProgress(max > 0 ? window.scrollY / max : 0);
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-0.5 origin-left bg-gradient-to-r from-red-600 via-rose-500 to-amber-400"
      style={{ transform: `scaleX(${progress})` }}
    />
  );
}
