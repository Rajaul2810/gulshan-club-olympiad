'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEvent } from '@/contexts/EventContext';
import { logosForYear } from '@/data/branding';
import { liveResultsForYear } from '@/data/live-results';

export default function ResultsPage() {
  const { eventLabel, year } = useEvent();
  const logo = logosForYear(year);
  const { results, embedUrl, year: sheetYear } = liveResultsForYear(year);

  return (
    <div className="min-h-screen bg-neutral-900">
      <header className="bg-gradient-to-r from-neutral-900 via-orange-950 to-neutral-900 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <Image
                key={logo.hero}
                src={logo.hero}
                alt={`Gulshan Club ${eventLabel}`}
                width={logo.heroHasBackground ? 85 : 60}
                height={60}
                className={`object-contain ${logo.heroHasBackground ? 'h-14 w-auto rounded-lg' : ''}`}
              />
              <div>
                <div className="inline-flex items-center gap-2 mb-2">
                  <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden>
                    <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75 animate-ping" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
                  </span>
                  <span className="uppercase tracking-wider text-xs font-extrabold text-red-300 animate-pulse">
                    Live
                  </span>
                </div>
                <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                  Results
                </h1>
                <p className="text-gray-400 mt-1">
                  {results.title}
                  {sheetYear !== year ? ` · showing ${sheetYear} sheet` : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/fixtures"
                className="px-4 py-2.5 rounded-xl bg-white/10 text-white hover:bg-white/20 text-sm font-medium"
              >
                View Fixtures
              </Link>
              <a
                href={results.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-pink-500 text-white text-sm font-semibold hover:opacity-90"
              >
                Open full sheet
              </a>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-4">
        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 flex items-start gap-3">
          <span className="relative flex h-2.5 w-2.5 mt-1.5 shrink-0" aria-hidden>
            <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75 animate-ping" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-400" />
          </span>
          <p className="text-sm text-red-100/90 leading-relaxed">
            Live results update during the Olympiad. Scroll inside the sheet below, or open the full
            Google Sheet if you need a larger view.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50 px-4 py-3">
            <p className="text-sm font-medium text-neutral-700 truncate">{results.title}</p>
            <a
              href={results.url}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-xs font-semibold text-orange-600 hover:text-orange-700"
            >
              Open in Google Sheets →
            </a>
          </div>
          <div className="relative w-full min-h-[70vh] bg-white">
            <iframe
              src={embedUrl}
              title={results.title}
              className="absolute inset-0 h-full w-full border-0"
              loading="lazy"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
