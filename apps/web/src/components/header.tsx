'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Film, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/', label: 'Home' },
  { href: '/movies', label: 'Movies' },
  { href: '/tv', label: 'TV Shows' },
];

export function Header() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-neutral-800 bg-neutral-950/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold text-white"
        >
          <Film className="h-6 w-6 text-red-500" />
          Cineorya
        </Link>

        <nav className="hidden items-center gap-6 sm:flex">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'text-sm font-medium text-neutral-400 transition-colors hover:text-white',
                pathname === item.href && 'text-white',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            href="/search"
            aria-label="Search"
            className={cn(
              'rounded-full p-2 text-neutral-300 hover:bg-neutral-800 hover:text-white',
              pathname === '/search' && 'text-white',
            )}
          >
            <Search className="h-5 w-5" />
          </Link>
          <Link
            href="/login"
            className="hidden text-sm font-medium text-neutral-300 hover:text-white sm:block"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-500"
          >
            Sign Up
          </Link>
        </div>
      </div>

      <nav className="flex items-center gap-4 overflow-x-auto border-t border-neutral-900 px-4 py-2 sm:hidden">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'text-sm font-medium whitespace-nowrap text-neutral-400',
              pathname === item.href && 'text-white',
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
