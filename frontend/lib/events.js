import { backend } from './authProxy';

// Tournaments come from the backend, where the admin creates them. Pages read them through this short
// cache, shared by every page and route in this server process (globalThis, because Next.js bundles
// pages and routes separately). Saving a tournament in the admin portal clears it (clearEventsCache).
const TTL_MS = 20_000;
const store = globalThis.__pncEvents || (globalThis.__pncEvents = { list: null, detail: new Map() });

async function fetchJson(path) {
  const response = await fetch(`${backend}${path}`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Backend ${response.status} for ${path}`);
  return response.json();
}

/** Published (and cancelled) tournaments, soonest first. [] when the backend can't be reached. */
export async function getEvents() {
  const hit = store.list;
  if (hit && Date.now() - hit.at < TTL_MS) return hit.events;
  try {
    const data = await fetchJson('/api/events');
    const events = data?.events || [];
    store.list = { at: Date.now(), events };
    return events;
  } catch {
    // Keep showing the last good list rather than an empty page while the backend restarts.
    return hit?.events || [];
  }
}

/** One tournament with its schedule and standings, or null when it doesn't exist (or is a draft). */
export async function getEventDetail(slug) {
  const key = String(slug || '');
  const hit = store.detail.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.data;
  try {
    const data = await fetchJson(`/api/events/${encodeURIComponent(key)}`);
    const value = data ? { event: data.event, matches: data.matches || [], standings: data.standings || [] } : null;
    store.detail.set(key, { at: Date.now(), data: value });
    return value;
  } catch {
    return hit?.data ?? null;
  }
}

export function clearEventsCache() {
  store.list = null;
  store.detail.clear();
}

/** The next tournament players can still enter, else the next one coming up, else null. */
export function nextEventOf(events) {
  const upcoming = events.filter((e) => e.phase !== 'cancelled' && e.phase !== 'finished');
  return upcoming.find((e) => e.phase === 'open') || upcoming[0] || null;
}
