import Link from 'next/link';
import { Dates, Day } from './Dates';
import { fmtDay, fmtTime } from '@/lib/format';
import { tournamentPath, fullName } from '@/lib/data';
import VideoThumb from './VideoThumb';

export const money = (n) => 'PKR ' + n.toLocaleString('en-US');

export function EventCard({ e, h = 'h3' }) {
  const H = h;
  return (
    <article className="ec glass rv">
      <H className="et"><Link href={`/events/${e.slug}`}>{e.name}</Link></H>
      <p>{e.summary}</p>
      <ul className="facts">
        <li><b>Dates</b><span><Dates start={e.start} end={e.end} /></span></li>
        <li><b>Venue</b><span>{e.venue}, Karachi</span></li>
        <li><b>Entry fee</b><span>{money(e.fee)} per player</span></li>
        <li><b>Prize money</b><span>{e.prize ? money(e.prize) : 'To be announced'}</span></li>
        <li><b>Register by</b><span><Day iso={e.deadline} /></span></li>
      </ul>
      <Link className="btn" href={`/events/${e.slug}/register`}>Register for the {e.name}</Link>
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
