import { abs } from '@/lib/site';
import { EVENTS, TOURNAMENTS, HIGHLIGHTS, tournamentPath } from '@/lib/data';
import { getMatches } from '@/lib/matchData';

// Regenerated on every build and revalidation. Replace lastModified with the updated_at field from your database.
export default function sitemap() {
  const now = new Date();
  const u = (p, d = now) => ({ url: abs(p), lastModified: d });
  const latest = (items, f) => new Date(Math.max(...items.map((i) => new Date(f(i)))));
  return [
    u('/'), u('/live'), u('/events', latest(EVENTS, (e) => e.start)), u('/tournaments', latest(TOURNAMENTS, (t) => t.end)),
    u('/highlights', latest(HIGHLIGHTS, (v) => v.date)), u('/winners', latest(TOURNAMENTS, (t) => t.end)), u('/about'),
    ...EVENTS.flatMap((e) => [u(`/events/${e.slug}`, new Date(e.start)), u(`/events/${e.slug}/register`, new Date(e.start))]),
    ...TOURNAMENTS.map((t) => u(tournamentPath(t), new Date(t.end))),
    ...getMatches().map((m) => u(`/matches/${m.id}`, new Date(m.start))),
  ];
}
