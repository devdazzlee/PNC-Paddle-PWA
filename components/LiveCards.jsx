'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { PT, point, useMatches } from '@/lib/matches';
import { shortNames, fmtDay, fmtTime } from '@/lib/format';
import { EVENTS } from '@/lib/data';
import { useRef } from 'react';

function Cell({ v, className = '' }) {
  const prev = useRef(v);
  const changed = prev.current !== v;
  useEffect(() => { prev.current = v; }, [v]);
  return <span key={v} className={(className + (changed ? ' fl' : '')).trim()}>{v}</span>;
}
const STATUS = { live: 'Live', scheduled: 'Scheduled', final: 'Final' };

function MatchCard({ m }) {
  const ev = EVENTS.find((e) => e.slug === m.event);
  return (
    <article className="mt">
      <div className="mh"><span>Court {m.court}</span><span className={'st ' + m.status}>{STATUS[m.status]}</span></div>
      <h3 className="mn"><Link href={`/matches/${m.id}`}>{m.n[0]} vs {m.n[1]}</Link></h3>
      {m.status === 'scheduled' ? (
        <p className="when"><time dateTime={m.start}>{fmtDay(m.start)}, {fmtTime(m.start)}</time> | {ev.name}</p>
      ) : (
        <>
          <div className="tm hd"><span /><span>Set</span><span>Gm</span><span>Pt</span></div>
          {[0, 1].map((k) => (
            <div className="tm" key={k}><b>{shortNames(m.n[k])}</b><Cell v={m.s[k]} /><Cell v={m.g[k]} /><Cell v={PT[m.p[k]]} className="pt" /></div>
          ))}
        </>
      )}
    </article>
  );
}

// all=true lists every match grouped by status (the /live page). Otherwise: live matches, or the next three scheduled.
export default function LiveCards({ all = false }) {
  const ms = useMatches();
  useEffect(() => {
    const timers = [];
    [1, 2].forEach((i) => {
      const loop = () => { timers[i] = setTimeout(() => { if (!document.hidden) point(i); loop(); }, 3000 + Math.random() * 3500 + i * 600); };
      loop();
    });
    return () => timers.forEach(clearTimeout);
  }, []);
  const live = ms.filter((m) => m.status === 'live'), next = ms.filter((m) => m.status === 'scheduled'), done = ms.filter((m) => m.status === 'final');
  const show = all ? [...live, ...next, ...done] : live.length ? live : next.slice(0, 3);
  return (
    <div className="sb glass">
      <h3 className="sh">{live.length ? 'Live now' : 'Next matches'}{live.length > 0 && <em>Live</em>}</h3>
      {!live.length && <p className="empty">No matches are live right now.</p>}
      {show.map((m) => <MatchCard key={m.id} m={m} />)}
    </div>
  );
}
