import { SITE, abs } from './site';
import { TOURNAMENTS, tournamentPath, fullName } from './data';
import { SAMPLE_EVENT } from './matchData';

const place = (venue) => ({ '@type': 'Place', name: venue, address: { '@type': 'PostalAddress', addressLocality: SITE.city, addressCountry: SITE.country } });
const ORG = abs('/#org');

export const orgGraph = () => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'SportsOrganization', '@id': ORG, name: SITE.name, sport: 'Padel', url: abs('/'), logo: abs('/logo.png'), email: SITE.email,
      address: { '@type': 'PostalAddress', addressLocality: SITE.city, addressCountry: SITE.country },
      ...(SITE.social.length ? { sameAs: SITE.social } : {}),
    },
    { '@type': 'WebSite', '@id': abs('/#website'), url: abs('/'), name: SITE.name, publisher: { '@id': ORG } },
  ],
});
// Tournaments come from the backend (lib/events.js): { slug, name, start, end, venue, city, fee, categories, phase, deadline }.
const AVAILABILITY = { open: 'InStock', closed: 'SoldOut', live: 'SoldOut', finished: 'SoldOut', cancelled: 'Discontinued' };
export const eventLd = (e) => {
  const fees = (e.categories || []).map((c) => c.fee).filter((n) => Number.isFinite(n));
  const price = fees.length ? Math.min(...fees) : e.fee;
  return {
    '@context': 'https://schema.org', '@type': 'SportsEvent', name: e.name, sport: 'Padel',
    ...(e.summary ? { description: e.summary } : {}),
    startDate: e.start, endDate: e.end,
    eventStatus: 'https://schema.org/' + (e.phase === 'cancelled' ? 'EventCancelled' : 'EventScheduled'),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: place(e.venue || SITE.city), organizer: { '@id': ORG },
    offers: {
      '@type': 'Offer', price: String(price || 0), priceCurrency: 'PKR', url: abs(`/events/${e.slug}`),
      availability: 'https://schema.org/' + (AVAILABILITY[e.phase] || 'InStock'),
      ...(e.deadline ? { validThrough: e.deadline } : {}),
    },
    url: abs(`/events/${e.slug}`),
  };
};
export const matchLd = (m) => ({
  '@context': 'https://schema.org', '@type': 'SportsEvent', name: `${m.n[0]} vs ${m.n[1]}`, sport: 'Padel', startDate: m.start,
  location: { '@type': 'Place', name: `${SAMPLE_EVENT.venue}, Court ${m.court}` },
  competitor: m.n.map((n) => ({ '@type': 'SportsTeam', name: n })),
  superEvent: { '@type': 'SportsEvent', name: SAMPLE_EVENT.name }, url: abs(`/matches/${m.id}`),
});
export const videoLd = (v) => ({
  '@context': 'https://schema.org', '@type': 'VideoObject', name: v.title, description: v.desc,
  thumbnailUrl: abs(v.poster || `/media/${v.slug}.webp`), uploadDate: v.date,
  ...(v.embedUrl ? { embedUrl: v.embedUrl } : {}),
  ...(v.src ? { contentUrl: abs(v.src) } : {}),
});
export const tournamentLd = (t) => ({
  '@context': 'https://schema.org', '@type': 'SportsEvent', name: fullName(t.name), sport: 'Padel', startDate: t.start, endDate: t.end,
  location: place(SITE.city), organizer: { '@id': ORG }, url: abs(tournamentPath(t)),
});
export const listLd = (items) => ({
  '@context': 'https://schema.org', '@type': 'ItemList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, url: abs(path) })),
});
export const pastList = () => listLd(TOURNAMENTS.map((t) => [fullName(t.name), tournamentPath(t)]));
export const winnersList = () => listLd(TOURNAMENTS.map((t) => [`${fullName(t.name)} ${t.year} winners`, tournamentPath(t)]));
