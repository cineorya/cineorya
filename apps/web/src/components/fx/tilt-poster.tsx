'use client';

import { useRef } from 'react';
import { cn } from '@/lib/utils';

const MAX_TILT_DEG = 10;

/**
 * Poster frame with a 3D tilt that follows the cursor plus a moving light
 * "glare" — the hover effect used on Apple TV / Letterboxd-style posters.
 * Mouse only: touch devices keep the plain lift effect, and
 * prefers-reduced-motion skips the tilt entirely.
 */
export function TiltPoster({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<number | null>(null);

  const reset = () => {
    const el = ref.current;
    if (!el) return;
    if (frame.current) cancelAnimationFrame(frame.current);
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--glare', '0');
  };

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ref.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width; // 0..1
    const y = (event.clientY - rect.top) / rect.height; // 0..1

    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty('--rx', `${(0.5 - y) * MAX_TILT_DEG}deg`);
      el.style.setProperty('--ry', `${(x - 0.5) * MAX_TILT_DEG}deg`);
      el.style.setProperty('--mx', `${x * 100}%`);
      el.style.setProperty('--my', `${y * 100}%`);
      el.style.setProperty('--glare', '1');
    });
  };

  return (
    <div className="[perspective:800px]">
      <div
        ref={ref}
        onPointerMove={handleMove}
        onPointerLeave={reset}
        style={{ transform: 'rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg))' }}
        className={cn(
          'relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-neutral-800 ring-1 ring-white/5',
          'shadow-lg shadow-black/40 transition-[transform,box-shadow] duration-300 ease-out [transform-style:preserve-3d] will-change-transform',
          'group-hover:shadow-2xl group-hover:shadow-red-900/40 group-hover:ring-red-500/50',
          'group-focus-visible:ring-2 group-focus-visible:ring-red-500',
          className,
        )}
      >
        {children}
        {/* Moving light reflection that tracks the cursor. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: 'var(--glare, 0)',
            background:
              'radial-gradient(circle at var(--mx,50%) var(--my,50%), rgb(255 255 255 / 0.28), transparent 55%)',
            mixBlendMode: 'overlay',
          }}
        />
        {/* Bottom vignette so overlay badges stay readable. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />
      </div>
    </div>
  );
}
