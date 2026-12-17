'use client';

import { useEffect } from 'react';
import './globals.css';

/**
 * Last-resort boundary for errors thrown in the root layout (providers, etc.).
 * It replaces the root layout, so it cannot rely on LocaleProvider or other context.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ar" dir="rtl" className="dark">
      <body className="font-sans antialiased bg-dark-950 text-white min-h-screen">
        <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-4 px-4 text-center">
          <h1 className="text-2xl font-bold">تعذّر تحميل الصفحة</h1>
          <p className="text-white/70">حدث خطأ غير متوقع. يرجى إعادة المحاولة.</p>
          <p className="text-sm text-white/50" dir="ltr">
            Something went wrong while loading this page. Please try again.
          </p>
          <div className="mt-2 flex gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-lg bg-cyan-500 px-5 py-2 font-semibold text-black"
            >
              إعادة المحاولة
            </button>
            {/* Full reload on purpose: the app shell is broken at this point. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="rounded-lg border border-white/20 px-5 py-2 font-semibold">
              الرئيسية
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
