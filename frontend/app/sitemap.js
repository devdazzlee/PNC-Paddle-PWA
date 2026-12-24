import { abs } from '@/lib/site';
import { TOURNAMENTS, HIGHLIGHTS, tournamentPath } from '@/lib/data';
import { getMatches } from '@/lib/matchData';
import { getEvents } from '@/lib/events';

// Built per request so tournaments the admin publishes are listed straight away.
export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const now = new Date();
  const events = await getEvents();
  const u = (p, d = now) => ({ url: abs(p), lastModified: d });
  const latest = (items, f) => (items.length ? new Date(Math.max(...items.map((i) => new Date(f(i))))) : now);
  return [
    u('/'), u('/live'), u('/events', latest(events, (e) => e.updatedAt || e.start)), u('/tournaments', latest(TOURNAMENTS, (t) => t.end)),
    u('/highlights', latest(HIGHLIGHTS, (v) => v.date)), u('/winners', latest(TOURNAMENTS, (t) => t.end)), u('/about'), u('/privacy'), u('/terms'),
    ...events.map((e) => u(`/events/${e.slug}`, new Date(e.updatedAt || e.start))),
    ...TOURNAMENTS.map((t) => u(tournamentPath(t), new Date(t.end))),
    ...getMatches().map((m) => u(`/matches/${m.id}`, new Date(m.start))),
  ];
}
