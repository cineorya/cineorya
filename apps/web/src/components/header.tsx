'use client';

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
        className="hidden items-center gap-2 sm:flex"
      >
        <div className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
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
        className="flex items-center gap-1.5 rounded-md border border-neutral-700 px-3 py-1.5 text-sm font-medium text-neutral-300 hover:bg-neutral-800 hover:text-white"
      >
        <LogOut className="h-4 w-4" />
        <span className="hidden sm:inline">Logout</span>
      </button>
    </div>
  );
}

export function Header() {
  const pathname = usePathname();
  const { isAuthenticated, user } = useAuth();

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
          {isAuthenticated && <NotificationBell />}
          <AuthArea />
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
