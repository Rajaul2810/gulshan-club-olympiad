export interface LiveResultsLink {
  title: string;
  /** Full Google Sheets share URL */
  url: string;
  /** Sheet ID used for the on-page embed */
  sheetId: string;
}

export const LIVE_RESULTS_BY_YEAR: Record<number, LiveResultsLink> = {
  2025: {
    title: 'Olympiad 2025 Results',
    sheetId: '1lKne5H-xRCX-T9Txe58c2JPERqgm_fQCRIhFAz_Q3Fc',
    url: 'https://docs.google.com/spreadsheets/d/1lKne5H-xRCX-T9Txe58c2JPERqgm_fQCRIhFAz_Q3Fc/edit?usp=sharing',
  },
  2026: {
    title: 'Olympiad 2026 Live Results',
    sheetId: '162aXFtWoPzmP8BaVX2iR-P8cX3lnlFddPv6LxC6dq3E',
    url: 'https://docs.google.com/spreadsheets/d/162aXFtWoPzmP8BaVX2iR-P8cX3lnlFddPv6LxC6dq3E/edit?usp=sharing',
  },
};

/** Live results sheet for the year, or the nearest available year. */
export function liveResultsForYear(year: number) {
  const years = Object.keys(LIVE_RESULTS_BY_YEAR).map(Number).sort((a, b) => b - a);
  const match = years.find((y) => y <= year) ?? years[years.length - 1];
  const results = LIVE_RESULTS_BY_YEAR[match];
  return {
    year: match,
    results,
    embedUrl: `https://docs.google.com/spreadsheets/d/${results.sheetId}/htmlembed?widget=true&headers=false`,
  };
}
