'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Info, Star } from 'lucide-react';
import { MovieCard as MovieCardType } from '@/types/catalog';
import { cn } from '@/lib/utils';

const SLIDE_MS = 7000;
const MAX_SLIDES = 5;

function getYear(date: string | null): string | null {
  if (!date) return null;
  const year = new Date(date).getFullYear();
  return Number.isNaN(year) ? null : String(year);
}

export function HomeHeroSkeleton() {
  return (
    <div className="relative h-[70vh] min-h-[460px] w-full overflow-hidden bg-neutral-900">
      <div className="absolute inset-0 animate-shimmer bg-[linear-gradient(110deg,#171717_8%,#262626_18%,#171717_33%)] bg-[length:200%_100%]" />
    </div>
  );
}

/**
 * Full-bleed rotating hero: crossfading backdrops with a slow Ken Burns
 * zoom, staggered text entrance per slide, and Stories-style progress
 * indicators. Runs continuously (no hover-pause: the header overlaps the
 * hero, so hover-pausing toggled on and off as the cursor moved and made
 * the bars look like they randomly froze).
 */
export function HomeHero({ cards }: { cards: MovieCardType[] }) {
  const slides = cards.filter((c) => c.backdropPath).slice(0, MAX_SLIDES);
  const [index, setIndex] = useState(0);

  // The active progress bar's CSS animation IS the slide timer: the slide
  // advances exactly when the bar finishes filling. A separate setTimeout
  // drifted out of sync with the bar (hover-pause restarted the timer from
  // zero while the bar resumed mid-way, and background tabs throttle
  // timers), so the bar would sit full and "lag" before the slide changed.
  const handleProgressEnd = () => {
    // Reduced-motion collapses animations to ~1ms — don't auto-rotate then.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setIndex((i) => (i + 1) % slides.length);
  };

  if (slides.length === 0) return null;

  // Guard against the slide list shrinking after a refetch.
  const current = index % slides.length;
  const active = slides[current];
  const href = `/${active.mediaType === 'movie' ? 'movies' : 'tv'}/${active.tmdbId}`;
  const year = getYear(active.releaseDate);

  return (
    <section
      className="relative h-[72vh] min-h-[480px] w-full overflow-hidden"
      aria-roledescription="carousel"
      aria-label="Trending now"
    >
      {/* Backdrops — all mounted, only the active one is visible, so the
          crossfade is a pure opacity transition (no image reload flash).
          The mask dissolves the bottom edge into whatever is behind the
          page (ambient glow) instead of a hard band of solid black. */}
      <div className="absolute inset-0 [mask-image:linear-gradient(to_bottom,#000_55%,transparent_100%)]">
      {slides.map((slide, i) => (
        <div
          key={`${slide.mediaType}-${slide.tmdbId}`}
          aria-hidden={i !== current}
          className={cn(
            'absolute inset-0 transition-opacity duration-[1400ms] ease-out',
            i === current ? 'opacity-100' : 'opacity-0',
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slide.backdropPath!}
            alt=""
            className={cn(
              'h-full w-full object-cover',
              i === current && 'animate-ken-burns',
            )}
          />
        </div>
      ))}

      {/* Cinematic gradients for text legibility (inside the mask, so
          they fade out with the image). */}
      <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/80 via-neutral-950/30 to-neutral-950/10" />
      <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/95 via-neutral-950/50 to-transparent" />
      </div>

      <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-16 sm:px-6 sm:pb-20">
        {/* Keyed by slide so the entrance animation replays each time. */}
        <div key={current} className="flex max-w-2xl flex-col gap-4">
          <span
            className="w-fit animate-fade-up rounded-full bg-red-600/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-red-300 ring-1 ring-red-500/40 backdrop-blur"
            style={{ animationDelay: '50ms' }}
          >
            #{current + 1} Trending today
          </span>
          <h1
            className="animate-fade-up text-4xl font-black leading-[1.05] tracking-tight text-white drop-shadow-2xl sm:text-6xl"
            style={{ animationDelay: '120ms' }}
          >
            {active.title}
          </h1>
          <div
            className="flex animate-fade-up items-center gap-3 text-sm text-neutral-300"
            style={{ animationDelay: '200ms' }}
          >
            {active.rating > 0 && (
              <span className="flex items-center gap-1 font-semibold text-yellow-300">
                <Star className="h-4 w-4 fill-current" />
                {active.rating.toFixed(1)}
              </span>
            )}
            {year && <span>{year}</span>}
            <span className="rounded border border-white/20 px-1.5 text-xs uppercase">
              {active.mediaType === 'movie' ? 'Movie' : 'TV'}
            </span>
          </div>
          {active.overview && (
            <p
              className="line-clamp-3 animate-fade-up text-base text-neutral-300 sm:text-lg"
              style={{ animationDelay: '280ms' }}
            >
              {active.overview}
            </p>
          )}
          <div
            className="mt-2 flex animate-fade-up flex-wrap gap-3"
            style={{ animationDelay: '360ms' }}
          >
            <Link
              href={href}
              className="btn-shine group inline-flex items-center gap-2 rounded-full bg-red-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-red-900/50 transition-all duration-300 hover:scale-105 hover:bg-red-500 hover:shadow-red-600/50"
            >
              <Info className="h-4 w-4" />
              More info
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/movies"
              className="inline-flex items-center gap-2 rounded-full bg-white/10 px-6 py-3 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur-md transition-all duration-300 hover:scale-105 hover:bg-white/20"
            >
              Browse catalog
            </Link>
          </div>
        </div>

        {slides.length > 1 && (
          <div className="mt-10 flex max-w-md gap-2">
            {slides.map((slide, i) => (
              <button
                key={`${slide.mediaType}-${slide.tmdbId}`}
                type="button"
                aria-label={`Show ${slide.title}`}
                aria-current={i === current}
                onClick={() => setIndex(i)}
                className="group/dot relative h-1 flex-1 overflow-hidden rounded-full bg-white/20 transition-all hover:h-1.5"
              >
                <span
                  key={i === current ? `active-${current}` : `idle-${i}`}
                  className={cn(
                    'absolute inset-0 origin-left rounded-full bg-white',
                    i < current && 'scale-x-100',
                    i > current && 'scale-x-0',
                    i === current && 'animate-progress',
                  )}
                  onAnimationEnd={i === current ? handleProgressEnd : undefined}
                  style={
                    i === current
                      ? {
                          animationDuration: `${SLIDE_MS}ms`,
                        }
                      : undefined
                  }
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
