'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-slate-50 px-4 font-sans text-slate-900">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold">Application Error</h1>
          <p className="mt-2 text-sm text-slate-600">
            We ran into an unexpected error. Please try refreshing the page.
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-xs text-slate-400">Reference: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="mt-6 inline-flex items-center justify-center rounded-md bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            Reload application
          </button>
        </div>
      </body>
    </html>
  );
}
