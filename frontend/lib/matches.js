'use client';
import { useSyncExternalStore } from 'react';
import { build, PT } from './matchData';

// Match list plus a small live score store. Court 1 is driven by the Tracker, the rest by timers in LiveCards.
export { PT };
const SERVER = build();
let state = build();
const subs = new Set();
const emit = () => { state = state.map((m) => ({ ...m, s: m.s && [...m.s], g: m.g && [...m.g], p: m.p && [...m.p] })); subs.forEach((f) => f()); };
function game(m, w) {
  const l = 1 - w;
  m.p = [0, 0]; m.g[w]++;
  if ((m.g[w] >= 6 && m.g[w] - m.g[l] >= 2) || m.g[w] === 7) { m.s[w]++; m.g = [0, 0]; if (m.s[w] >= 2) m.s = [0, 0]; }
}
export function point(i, fw) {
  const m = state[i];
  if (!m || m.status !== 'live') return;
  const w = fw == null ? (Math.random() < 0.5 ? 0 : 1) : fw, l = 1 - w;
  if (m.p[l] === 4) m.p[l] = 3;
  else if (m.p[w] === 4 || (m.p[w] === 3 && m.p[l] < 3)) game(m, w);
  else if (m.p[w] === 3 && m.p[l] === 3) m.p[w] = 4;
  else m.p[w]++;
  emit();
}
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useMatches = () => useSyncExternalStore(subscribe, () => state, () => SERVER);
export const COURT1 = SERVER[0];
