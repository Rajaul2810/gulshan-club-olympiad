export interface FixtureDocument {
  title: string;
  /** Path of the PDF inside /public */
  file: string;
}

export const FIXTURES_PDF_BY_YEAR: Record<number, FixtureDocument> = {
  2025: { title: 'Fixtures 2025', file: '/Fixture.pdf' },
  2026: { title: 'Fixtures Brochure 2026', file: '/Fixture_Brochure_2026.pdf' },
};

/** Fixture PDF for the year, or the nearest available year if that year has none. */
export function fixturesPdfForYear(year: number) {
  const years = Object.keys(FIXTURES_PDF_BY_YEAR).map(Number).sort((a, b) => b - a);
  const match = years.find((y) => y <= year) ?? years[years.length - 1];
  return { year: match, fixtures: FIXTURES_PDF_BY_YEAR[match] };
}
