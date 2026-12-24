import Link from 'next/link';
import { Dates, Day } from './Dates';
import { fmtDay, fmtTime } from '@/lib/format';
import { tournamentPath, fullName } from '@/lib/data';
import VideoThumb from './VideoThumb';

export const money = (n) => 'PKR ' + Number(n || 0).toLocaleString('en-US');

const PHASE = {
  open: 'Registration open', closed: 'Registration closed', live: 'Happening now', finished: 'Finished', cancelled: 'Cancelled',
};

/** "PKR 2,500 per player", or "PKR 2,000 to 3,000 per player" when categories differ. */
export function feeText(e) {
  const fees = [...new Set((e.categories || []).map((c) => c.fee).filter((n) => Number.isFinite(n)))].sort((a, b) => a - b);
  if (fees.length > 1) return `${money(fees[0])} to ${fees[fees.length - 1].toLocaleString('en-US')} per player`;
  return `${money(fees.length ? fees[0] : e.fee)} per player`;
}

export const registerHref = (e) => `/dashboard?tab=register&event=${encodeURIComponent(e.slug)}`;

export function EventCard({ e, h = 'h3' }) {
  const H = h;
  const open = e.phase === 'open';
  return (
    <article className="ec glass rv">
      <div className="ec-top">
        <span className={`ec-phase ${e.phase}`}>{PHASE[e.phase] || 'Coming up'}</span>
        {e.categories?.length > 0 && <span className="ec-cats">{e.categories.map((c) => c.label).join(' · ')}</span>}
      </div>
      <H className="et"><Link href={`/events/${e.slug}`}>{e.name}</Link></H>
      {e.summary && <p>{e.summary}</p>}
      <ul className="facts">
        <li><b>Dates</b><span><Dates start={e.start} end={e.end} /></span></li>
        <li><b>Venue</b><span>{[e.venue, e.city || 'Karachi'].filter(Boolean).join(', ')}</span></li>
        <li><b>Entry fee</b><span>{feeText(e)}</span></li>
        <li><b>Prize money</b><span>{e.prize ? money(e.prize) : 'To be announced'}</span></li>
        {e.deadline && <li><b>Register by</b><span><Day iso={e.deadline} /></span></li>}
      </ul>
      {open
        ? <Link className="btn" href={registerHref(e)}>Register for the {e.name}</Link>
        : <Link className="btn o" href={`/events/${e.slug}`}>{e.phase === 'cancelled' ? 'See the notice' : 'Schedule and results'}</Link>}
    </article>
  );
}

export function TournamentCard({ t, i = 0, h = 'h3' }) {
  const H = h, n = fullName(t.name);
  return (
    <article className="tc rv" style={{ '--i': i }}>
      <span className="yr" aria-hidden="true">{t.year}</span>
      <div className="tp"><em>{t.category}</em><span>{t.teams} teams</span></div>
      <div><H><Link href={tournamentPath(t)}>{n}</Link></H><p className="dd"><Dates start={t.start} end={t.end} /></p></div>
      <div className="wn">
        <small>Winner</small><b>{t.winner}</b>
        <span>Runner-up: {t.runnerUp}. Final score {t.score}.</span>
        <Link className="more" href={tournamentPath(t)}>{n} results</Link>
      </div>
    </article>
  );
}

export function HighlightCard({ v, tournament }) {
  return (
    <article className="hc rv" id={v.slug}>
      <VideoThumb title={v.title} embedUrl={v.embedUrl} src={v.src} poster={v.poster} />
      <h3><Link href={`/highlights#${v.slug}`}>{v.title}</Link></h3>
      <p>{v.desc}</p>
      <small><Day iso={v.date} />{tournament ? ' | ' + fullName(tournament.name) : ''}</small>
    </article>
  );
}

export const when = (iso) => `${fmtDay(iso)}, ${fmtTime(iso)}`;
