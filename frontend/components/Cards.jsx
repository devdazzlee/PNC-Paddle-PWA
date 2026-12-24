import Link from 'next/link';
import { Dates, Day } from './Dates';
import { fmtDay, fmtTime } from '@/lib/format';
import { tournamentPath, fullName } from '@/lib/data';
import VideoThumb from './VideoThumb';
import { IconArrow, IconCalendar, IconClock, IconPin, IconTicket, IconTrophy, IconUsers } from './Icons';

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

// Whole days until registration closes, or null once it has. Cards render on the server, per request.
function daysLeft(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms < 0) return null;
  return Math.floor(ms / 86_400_000);
}

const stripBrand = (name) => name.replace(/^PNC Padel\s+/i, '');

export function EventCard({ e, h = 'h3', i = 0 }) {
  const H = h;
  const open = e.phase === 'open';
  const left = open && e.deadline ? daysLeft(e.deadline) : null;
  const details = `/events/${e.slug}`;
  return (
    <article className={`ec glass rv ${e.phase}`} style={{ '--i': i }}>
      <div className="ec-in">
        <div className="ec-main">
          <div className="ec-top">
            <span className={`ec-phase ${e.phase}`}>{PHASE[e.phase] || 'Coming up'}</span>
            {left !== null && <span className="ec-left">{left === 0 ? 'Closes today' : `${left} ${left === 1 ? 'day' : 'days'} left to enter`}</span>}
          </div>
          <H className="ec-title"><Link href={details}>{e.name}</Link></H>
          {e.summary && <p className="ec-sum">{e.summary}</p>}
          {e.categories?.length > 0 && (
            <ul className="ec-chips" aria-label="Categories">
              {e.categories.map((c) => <li key={c.key}>{c.label}</li>)}
            </ul>
          )}
          <div className="ec-acts">
            {open && <Link className="btn on" href={registerHref(e)}>Register now<span className="sr"> for the {e.name}</span></Link>}
            <Link className="btn o" href={details}>
              {open ? 'View details' : e.phase === 'cancelled' ? 'See the notice' : 'Schedule and results'}
            </Link>
          </div>
        </div>
        <dl className="ec-facts">
          <div><dt><IconCalendar />Dates</dt><dd><Dates start={e.start} end={e.end} /></dd></div>
          <div><dt><IconPin />Venue</dt><dd>{[e.venue, e.city || 'Karachi'].filter(Boolean).join(', ')}</dd></div>
          <div><dt><IconTicket />Entry fee</dt><dd>{feeText(e)}</dd></div>
          <div><dt><IconTrophy />Prize money</dt><dd>{e.prize ? money(e.prize) : 'To be announced'}</dd></div>
          {e.deadline && <div className="wide"><dt><IconClock />Register by</dt><dd><Day iso={e.deadline} /></dd></div>}
        </dl>
      </div>
    </article>
  );
}

export function TournamentCard({ t, i = 0, h = 'h3' }) {
  const H = h, n = fullName(t.name), href = tournamentPath(t);
  return (
    <article className="tc rv" style={{ '--i': i }}>
      <span className="yr" aria-hidden="true">{t.year}</span>
      <div className="tc-top">
        <span className="tc-cat">{t.category}</span>
        <span className="tc-teams"><IconUsers />{t.teams} teams</span>
      </div>
      <div className="tc-head">
        <H className="tc-title"><Link href={href}><small>PNC Padel</small> {stripBrand(n)}</Link></H>
        <p className="tc-date"><IconCalendar /><Dates start={t.start} end={t.end} /></p>
      </div>
      <div className="tc-win">
        <span className="tc-k"><IconTrophy />Winner</span>
        <b>{t.winner}</b>
        <span className="tc-ru">Runner-up: {t.runnerUp}</span>
        <span className="tc-score">Final <strong>{t.score}</strong></span>
      </div>
      <Link className="tc-more" href={href}>Full results<span className="sr"> of the {n}</span><IconArrow /></Link>
    </article>
  );
}

export function HighlightCard({ v, tournament, h = 'h3', i = 0 }) {
  const H = h;
  return (
    <article className="hc glass rv" id={v.slug} style={{ '--i': i }}>
      <VideoThumb title={v.title} embedUrl={v.embedUrl} src={v.src} poster={v.poster} />
      <div className="hc-body">
        <p className="hc-meta">
          <span><IconCalendar /><Day iso={v.date} /></span>
          {tournament && <span className="hc-tag">{stripBrand(fullName(tournament.name))}</span>}
        </p>
        <H className="hc-title"><Link href={`/highlights#${v.slug}`}>{v.title}</Link></H>
        <p className="hc-desc">{v.desc}</p>
      </div>
    </article>
  );
}

export const when = (iso) => `${fmtDay(iso)}, ${fmtTime(iso)}`;
