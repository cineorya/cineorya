'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Film, LogOut, Search, User as UserIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';
import { NotificationBell } from '@/components/notifications/notification-bell';

const baseNavItems = [
  { href: '/', label: 'Home' },
  { href: '/movies', label: 'Movies' },
  { href: '/tv', label: 'TV Shows' },
];

function AuthArea() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  if (loading) {
    return <div className="h-8 w-20 animate-pulse rounded-md bg-neutral-800" />;
  }

  if (!user) {
    return (
      <>
        <Link
          href="/login"
          className="hidden text-sm font-medium text-neutral-300 hover:text-white lg:block"
        >
          Login
        </Link>
        <Link
          href="/register"
          className="btn-shine rounded-full bg-red-600 px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-red-900/40 transition-all duration-300 hover:scale-105 hover:bg-red-500"
        >
          Sign Up
        </Link>
      </>
    );
  }

  const handleLogout = async () => {
    await logout();
    router.push('/');
  };

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/profile"
        className="hidden items-center gap-2 lg:flex"
      >
        <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-neutral-800 ring-2 ring-transparent transition-all duration-300 hover:ring-red-500/70">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt={user.username}
              className="h-full w-full object-cover"
            />
          ) : (
            <UserIcon className="h-4 w-4 text-neutral-500" />
          )}
        </div>
        <span className="max-w-[120px] truncate text-sm font-medium text-neutral-200 hover:text-white">
          {user.username}
        </span>
      </Link>
      <button
        type="button"
        onClick={handleLogout}
        aria-label="Logout"
        className="flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-sm font-medium text-neutral-300 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white"
      >
        <LogOut className="h-4 w-4" />
        <span className="hidden lg:inline">Logout</span>
      </button>
    </div>
  );
}

function useScrolled(threshold = 12) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [threshold]);
  return scrolled;
}

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

/** Desktop nav with a pill indicator that slides to the active item. */
function DesktopNav({
  items,
  pathname,
}: {
  items: { href: string; label: string }[];
  pathname: string;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(
    null,
  );
  const [hovered, setHovered] = useState<string | null>(null);
  const activeHref = items.find((i) => isActive(pathname, i.href))?.href;
  const target = hovered ?? activeHref;

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav || !target) {
      setPill(null);
      return;
    }
    const el = nav.querySelector<HTMLElement>(`[data-href="${target}"]`);
    if (!el) return;
    setPill({ left: el.offsetLeft, width: el.offsetWidth });
  }, [target, items.length]);

  return (
    <nav
      ref={navRef}
      onMouseLeave={() => setHovered(null)}
      className="relative hidden items-center gap-1 rounded-full bg-white/[0.04] p-1 ring-1 ring-white/10 backdrop-blur-md lg:flex"
    >
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-1 rounded-full bg-white/10 shadow-inner transition-all duration-500 ease-[var(--ease-out-expo)]',
          !pill && 'opacity-0',
        )}
        style={pill ? { left: pill.left, width: pill.width } : undefined}
      />
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          data-href={item.href}
          onMouseEnter={() => setHovered(item.href)}
          className={cn(
            'relative z-10 rounded-full px-3.5 py-1.5 text-sm font-medium text-neutral-400 transition-colors duration-300 hover:text-white',
            isActive(pathname, item.href) && 'text-white',
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function Header() {
  const pathname = usePathname();
  const { isAuthenticated, user } = useAuth();
  const scrolled = useScrolled();
  // On the home page the header floats over the hero until you scroll.
  const transparent = pathname === '/' && !scrolled;

  const navItems = isAuthenticated
    ? [
        ...baseNavItems,
        { href: '/watchlist', label: 'Watchlist' },
        { href: '/recommendations', label: 'For You' },
        { href: '/friends', label: 'Friends' },
        ...(user?.role === 'ADMIN' ? [{ href: '/admin', label: 'Admin' }] : []),
      ]
    : baseNavItems;

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500',
        transparent
          ? 'border-transparent bg-neutral-950/90 lg:bg-transparent'
          : 'border-white/5 bg-neutral-950/70 shadow-2xl shadow-black/40 backdrop-blur-xl backdrop-saturate-150',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="group flex items-center gap-2 text-lg font-bold tracking-tight text-white"
        >
          <span className="relative flex">
            <span className="absolute inset-0 rounded-full bg-red-500/60 opacity-0 blur-md transition-opacity duration-500 group-hover:opacity-100" />
            <Film className="relative h-6 w-6 text-red-500 transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110" />
          </span>
          Cineorya
        </Link>

        <DesktopNav items={navItems} pathname={pathname} />

        <div className="flex items-center gap-3">
          <Link
            href="/search"
            aria-label="Search"
            className={cn(
              'rounded-full p-2 text-neutral-300 transition-all duration-300 hover:scale-110 hover:bg-white/10 hover:text-white',
              pathname === '/search' && 'text-white',
            )}
          >
            <Search className="h-5 w-5" />
          </Link>
          {isAuthenticated && <NotificationBell />}
          <AuthArea />
        </div>
      </div>

      <nav className="no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-white/5 px-4 py-2 lg:hidden">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium text-neutral-400 transition-colors',
              isActive(pathname, item.href) && 'bg-white/10 text-white',
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
