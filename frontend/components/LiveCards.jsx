'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { PT, point, useMatches } from '@/lib/matches';
import { SAMPLE_EVENT } from '@/lib/matchData';
import { shortNames, fmtDay, fmtTime } from '@/lib/format';
import { IconClock } from './Icons';

function Cell({ v, className = '' }) {
  const prev = useRef(v);
  const changed = prev.current !== v;
  useEffect(() => { prev.current = v; }, [v]);
  return <span key={v} className={(className + (changed ? ' fl' : '')).trim()}>{v}</span>;
}
const STATUS = { live: 'Live', scheduled: 'Scheduled', final: 'Final' };

function MatchCard({ m }) {
  const href = `/matches/${m.id}`;
  return (
    <article className={`mt ${m.status}`}>
      <div className="mt-head">
        <span className="mt-court">Court {m.court}</span>
        <span className={`mt-st ${m.status}`}>{STATUS[m.status]}</span>
      </div>
      {m.status === 'scheduled' ? (
        <h3 className="mt-teams">
          <Link href={href}><span>{m.n[0]}</span> <i>vs</i> <span>{m.n[1]}</span></Link>
        </h3>
      ) : (
        <>
          <h3 className="sr"><Link href={href}>{m.n[0]} vs {m.n[1]}</Link></h3>
          <div className="mt-score" aria-label={`${m.n[0]} against ${m.n[1]}`}>
            <div className="tm hd" aria-hidden="true"><span /><span>Set</span><span>Gm</span><span>Pt</span></div>
            {[0, 1].map((k) => (
              <div className="tm" key={k}><b>{shortNames(m.n[k])}</b><Cell v={m.s[k]} /><Cell v={m.g[k]} /><Cell v={PT[m.p[k]]} className="pt" /></div>
            ))}
          </div>
        </>
      )}
      <p className="mt-foot">
        <IconClock />
        <time dateTime={m.start}>{fmtDay(m.start)} · {fmtTime(m.start)}</time>
        <span className="mt-ev">{SAMPLE_EVENT.name}</span>
      </p>
    </article>
  );
}

function Group({ title, matches, live = false }) {
  if (!matches.length) return null;
  return (
    <section className="lv-group" aria-label={title}>
      <h2 className="lv-h">{title}{live ? <em>Live</em> : <span>{matches.length}</span>}</h2>
      <div className="mt-grid">{matches.map((m) => <MatchCard key={m.id} m={m} />)}</div>
    </section>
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

  if (all) {
    return (
      <div className="lv-all">
        {!live.length && (
          <p className="lv-note glass"><span className="lv-dot" aria-hidden="true" />No matches are live right now. The next matches are listed below.</p>
        )}
        <Group title="Live now" matches={live} live />
        <Group title="Coming up" matches={next} />
        <Group title="Finished" matches={done} />
      </div>
    );
  }

  const show = live.length ? live : next.slice(0, 3);
  return (
    <div className="sb glass">
      <h3 className="sh">{live.length ? 'Live now' : 'Next matches'}{live.length > 0 && <em>Live</em>}</h3>
      {!live.length && <p className="empty">No matches are live right now.</p>}
      <div className="mt-list">{show.map((m) => <MatchCard key={m.id} m={m} />)}</div>
    </div>
  );
}
