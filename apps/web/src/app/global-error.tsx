'use client';

// Only rendered if the root layout itself throws — replaces it entirely,
// so (unlike error.tsx) it must supply its own <html>/<body>.
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col items-center justify-center gap-4 bg-neutral-950 px-4 text-center text-neutral-100">
        <h1 className="text-3xl font-bold text-white">Something went wrong</h1>
        <p className="max-w-sm text-neutral-400">
          Cineorya hit an unexpected error. Please try again.
        </p>
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Try again
        </button>
      </body>
    </html>
  );
}
