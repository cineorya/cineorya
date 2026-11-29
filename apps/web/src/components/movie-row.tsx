'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MovieCard as MovieCardType } from '@/types/catalog';
import { cn } from '@/lib/utils';
import { MovieCard } from './movie-card';
import { Skeleton } from './ui/skeleton';
import { Reveal } from './fx/reveal';

export function MovieRowSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex w-40 flex-shrink-0 flex-col gap-2 sm:w-48">
          <Skeleton className="aspect-[2/3] w-full rounded-xl" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

/**
 * Horizontal scroller with snap points, faded edges and prev/next buttons
 * that only appear when there is something to scroll to.
 */
export function Carousel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const updateArrows = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    const el = scroller.current;
    if (!el) return;
    const observer = new ResizeObserver(updateArrows);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateArrows]);

  const scrollBy = (direction: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  const arrow =
    'absolute top-[38%] z-10 hidden -translate-y-1/2 items-center justify-center rounded-full bg-neutral-900/80 p-2.5 text-white shadow-xl ring-1 ring-white/10 backdrop-blur-md transition-all duration-300 hover:scale-110 hover:bg-red-600 md:flex';

  return (
    <div className="group/carousel relative">
      <button
        type="button"
        aria-label="Scroll left"
        onClick={() => scrollBy(-1)}
        className={cn(
          arrow,
          '-left-3',
          canPrev
            ? 'opacity-0 group-hover/carousel:opacity-100'
            : 'pointer-events-none opacity-0',
        )}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div
        ref={scroller}
        onScroll={updateArrows}
        className={cn(
          'stagger no-scrollbar edge-fade-x flex snap-x snap-mandatory scroll-px-1 gap-4 overflow-x-auto px-1 pb-6 pt-2',
          '[&>*]:snap-start',
          className,
        )}
      >
        {children}
      </div>
      <button
        type="button"
        aria-label="Scroll right"
        onClick={() => scrollBy(1)}
        className={cn(
          arrow,
          '-right-3',
          canNext
            ? 'opacity-0 group-hover/carousel:opacity-100'
            : 'pointer-events-none opacity-0',
        )}
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}

export function SectionTitle({
  children,
  action,
}: {
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight text-white sm:text-2xl">
        <span className="h-6 w-1 rounded-full bg-gradient-to-b from-red-500 to-amber-400" />
        {children}
      </h2>
      {action}
    </div>
  );
}

export function MovieRow({
  title,
  cards,
}: {
  title: string;
  cards: MovieCardType[];
}) {
  if (cards.length === 0) {
    return (
      <section>
        <SectionTitle>{title}</SectionTitle>
        <p className="text-sm text-neutral-500">Nothing to show yet.</p>
      </section>
    );
  }

  return (
    <Reveal as="section">
      <SectionTitle>{title}</SectionTitle>
      <Carousel>
        {cards.map((card) => (
          <MovieCard
            key={`${card.mediaType}-${card.tmdbId}`}
            card={card}
            className="w-40 flex-shrink-0 sm:w-48"
          />
        ))}
      </Carousel>
    </Reveal>
  );
}
