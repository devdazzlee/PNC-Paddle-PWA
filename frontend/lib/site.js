// Central site settings. Set these in .env.local (staging) or your host (production).
export const SITE = {
  name: 'PNC Padel',
  url: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, ''),
  email: 'pncpadel@gmail.com',
  city: 'Karachi',
  country: 'PK',
  countryName: 'Pakistan',
  social: [], // add full profile URLs, e.g. 'https://www.instagram.com/handle'. They become sameAs in the schema.
  // Only the production domain is indexable. Everything else is noindex.
  prod: process.env.NEXT_PUBLIC_SITE_ENV === 'production',
  // Where players send the entry fee, shown on the payment step. Fill in to show it, e.g.
  // payment: { bank: 'Meezan Bank', title: 'PNC Padel', account: 'PK00 MEZN 0000 0000 0000 0000' },
  payment: null,
  // Simulated live scores. Set NEXT_PUBLIC_LIVE_DEMO=0 to see the real empty state.
  liveDemo: process.env.NEXT_PUBLIC_LIVE_DEMO !== '0',
};
export const abs = (p = '/') => SITE.url + p;
export const robotsMeta = () => ({ index: SITE.prod, follow: SITE.prod });
export const TITLE = 'PNC Padel Karachi | Padel Tournaments, Live Scores, Results';
export const DESC = 'Follow PNC Padel tournaments in Karachi: live scores, upcoming events and registration, match highlights, past results and winning teams.';
