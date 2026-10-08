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
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Link
            href="/"
            className="flex items-center gap-2 text-xl font-bold text-white"
          >
            <Film className="h-6 w-6 text-red-500" />
            Cineorya
          </Link>
          <div>
            <h1 className="text-lg font-semibold text-white">{title}</h1>
            <p className="text-sm text-neutral-400">{subtitle}</p>
          </div>
        </div>

        <div className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-6 shadow-xl">
          {children}
        </div>

        <p className="mt-4 text-center text-sm text-neutral-500">{footer}</p>
      </div>
    </div>
  );
}
