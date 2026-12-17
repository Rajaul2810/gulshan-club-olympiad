'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEvent } from '@/contexts/EventContext';
import { logosForYear } from '@/data/branding';

const LEADERBOARDS = [
  { src: '/images/LeaderBoard-2026.jpg', alt: 'Olympiad 2026 Leaderboard' },
  { src: '/images/LeaderBoard-02-2026.jpg', alt: 'Olympiad 2026 Leaderboard 2' },
] as const;

export default function ResultsPage() {
  const { eventLabel, year } = useEvent();
  const logo = logosForYear(year);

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
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                Results
              </h1>
            </div>

            <Link
              href="/fixtures"
              className="px-4 py-2.5 rounded-xl bg-white/10 text-white hover:bg-white/20 text-sm font-medium w-fit"
            >
              View Fixtures
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {LEADERBOARDS.map((board) => (
          <div
            key={board.src}
            className="relative w-full overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 shadow-2xl"
          >
            <Image
              src={board.src}
              alt={board.alt}
              width={1600}
              height={2200}
              className="h-auto w-full object-contain"
              sizes="(max-width: 1280px) 100vw, 1280px"
              priority={board.src === LEADERBOARDS[0].src}
            />
          </div>
        ))}
      </main>
    </div>
  );
}
