'use client';

import Link from 'next/link';
import { Film } from 'lucide-react';

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  // Cursor-following spotlight inside the card.
  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--sx', `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty('--sy', `${event.clientY - rect.top}px`);
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex animate-fade-up flex-col items-center gap-3 text-center">
          <Link
            href="/"
            className="group flex items-center gap-2 text-2xl font-black tracking-tight text-white"
          >
            <span className="relative flex">
              <span className="absolute inset-0 animate-pulse rounded-full bg-red-500/50 blur-lg" />
              <Film className="relative h-7 w-7 text-red-500 transition-transform duration-500 group-hover:-rotate-12" />
            </span>
            Cineorya
          </Link>
          <div>
            <h1 className="text-gradient text-2xl font-bold">{title}</h1>
            <p className="mt-1 text-sm text-neutral-400">{subtitle}</p>
          </div>
        </div>

        <div
          onPointerMove={handleMove}
          className="glow-border animate-fade-up rounded-2xl shadow-2xl shadow-red-950/30"
          style={{ animationDelay: '120ms' }}
        >
          <div
            className="relative overflow-hidden rounded-2xl bg-neutral-900/70 p-6 backdrop-blur-xl"
            style={{
              backgroundImage:
                'radial-gradient(280px circle at var(--sx, 50%) var(--sy, -20%), rgb(239 68 68 / 0.12), transparent 70%)',
            }}
          >
            {children}
          </div>
        </div>

        <p
          className="mt-5 animate-fade-up text-center text-sm text-neutral-500"
          style={{ animationDelay: '220ms' }}
        >
          {footer}
        </p>
      </div>
    </div>
  );
}
