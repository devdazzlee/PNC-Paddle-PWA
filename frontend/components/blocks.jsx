import Link from 'next/link';
import { Dates, Day } from './Dates';
import { EventCard, TournamentCard, HighlightCard, feeText, registerHref } from './Cards';
import LiveCards from './LiveCards';
import LiveVisual from './LiveVisual';
import { TOURNAMENTS, HIGHLIGHTS, fullName, tournamentPath } from '@/lib/data';
import { SITE } from '@/lib/site';

// event: the next tournament (lib/events.js nextEventOf), or null when none is announced yet.
export function Hero({ event: e = null }) {
  return (
    <section className="s h" id="top" aria-labelledby="h1">
      <div className="wrap">
        <h1 id="h1" data-split>PNC Padel: Padel Tournaments in Karachi</h1>
        <div className="row">
          <div>
            <p className="lead rv">
              PNC Padel runs padel tournaments in Karachi, Pakistan. Follow live scores, register for the next event, watch highlights and see who won each tournament.
              {e && <> Next up is the <Link href={`/events/${e.slug}`}>{e.name}</Link>, <Dates start={e.start} end={e.end} />{e.venue ? `, at ${e.venue}` : ''}.</>}
            </p>
            <div className="acts rv">
              {e && e.phase === 'open'
                ? <Link className="btn" href={registerHref(e)}>Register for the {e.name}</Link>
                : <Link className="btn" href="/signup">Create a player account</Link>}
              <Link className="btn o" href="/events">All upcoming events</Link>
            </div>
          </div>
          <div className="cue" aria-hidden="true"><i />Scroll to enter the court</div>
        </div>
      </div>
    </section>
  );
}

export function LiveBlock() {
  return (
    <section className="s" id="live" aria-labelledby="h-live">
      <div className="wrap">
        <h2 id="h-live" data-split>Live padel scores</h2>
        <p className="lead rv">Live scores from every court, updated as points are played. When no match is on, the next scheduled matches are listed below.</p>
        <div className="lv2 rv"><LiveVisual /><LiveCards /></div>
        <p className="more2 rv"><Link href="/live">All live and scheduled padel matches</Link></p>
      </div>
    </section>
  );
}

export function UpcomingBlock({ events = [] }) {
  const upcoming = events.filter((ev) => ev.phase !== 'finished').slice(0, 3);
  const e = upcoming.find((ev) => ev.phase === 'open') || upcoming.find((ev) => ev.phase !== 'cancelled') || null;
  return (
    <section className="s" id="events" aria-labelledby="h-events">
      <div className="wrap">
        <h2 id="h-events" data-split>Upcoming padel tournaments in Karachi</h2>
        {e ? (
          <p className="lead rv">
            The next PNC Padel tournament is the {e.name}, <Dates start={e.start} end={e.end} />{e.venue ? ` at ${e.venue}` : ''}. Entry is {feeText(e)}.
            {e.phase === 'open' && e.deadline && <> Registration closes on <Day iso={e.deadline} />.</>}
          </p>
        ) : (
          <p className="lead rv">The next tournament will be announced here soon. Create a player account and you will get a notification the moment it opens.</p>
        )}
        {upcoming.length > 0 && <div className="evs">{upcoming.map((ev, i) => <EventCard key={ev.slug} e={ev} i={i} />)}</div>}
        <p className="more2 rv"><Link href="/events">All upcoming PNC Padel events</Link></p>
      </div>
    </section>
  );
}

export function HighlightsBlock() {
  return (
    <section className="s" id="highlights" aria-labelledby="h-hl">
      <div className="wrap">
        <h2 id="h-hl" data-split>Padel match highlights</h2>
        <p className="lead rv">The best rallies and moments from PNC Padel tournaments in Karachi.</p>
        <div className="hls">{HIGHLIGHTS.map((v, i) => <HighlightCard key={v.slug} v={v} i={i} tournament={TOURNAMENTS.find((t) => t.slug === v.tournament)} />)}</div>
        <p className="more2 rv"><Link href="/highlights">All PNC Padel highlight videos</Link></p>
      </div>
    </section>
  );
}

export function PastBlock() {
  return (
    <section className="s" id="tournaments" aria-labelledby="h-past">
      <div className="wrap">
        <h2 id="h-past" data-split>Past padel tournaments and results</h2>
        <p className="lead rv">PNC Padel has run {TOURNAMENTS.length} tournaments in Karachi. Each card links to the full results.</p>
        <div className="tcs">{TOURNAMENTS.slice(0, 3).map((t, i) => <TournamentCard key={t.slug + t.year} t={t} i={i} />)}</div>
        <p className="more2 rv"><Link href="/tournaments">All past PNC Padel tournaments and results</Link></p>
      </div>
    </section>
  );
}

export function WinnersTable({ rows = TOURNAMENTS }) {
  return (
    <div className="tw glass">
      <table className="wt">
        <caption className="sr">PNC Padel tournament winners and runners-up</caption>
        <thead><tr><th scope="col">Tournament</th><th scope="col">Year</th><th scope="col">Winners</th><th scope="col">Runners-up</th><th scope="col">Final score</th></tr></thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.slug + t.year}>
              <th scope="row"><Link href={tournamentPath(t)}>{fullName(t.name)}</Link></th>
              <td data-label="Year">{t.year}</td><td data-label="Winners">{t.winner}</td><td data-label="Runners-up">{t.runnerUp}</td><td data-label="Final score">{t.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function WinnersBlock() {
  return (
    <section className="s" id="winners" aria-labelledby="h-win">
      <div className="wrap">
        <h2 id="h-win" data-split>Tournament winners</h2>
        <p className="lead rv">Every PNC Padel tournament winner and runner-up, listed by tournament.</p>
        <div className="rv"><WinnersTable rows={TOURNAMENTS.slice(0, 6)} /></div>
        <p className="more2 rv"><Link href="/winners">Full list of PNC Padel tournament winners</Link></p>
      </div>
    </section>
  );
}

export function AboutBlock() {
  return (
    <section className="s" id="about" aria-labelledby="h-about">
      <div className="wrap">
        <h2 id="h-about" data-split>About PNC Padel</h2>
        <p className="lead rv">PNC Padel is a padel club and tournament organiser based in {SITE.city}, {SITE.countryName}. It runs open tournaments for players of every level, with live scores and full results published online.</p>
        <ul className="facts rv" style={{ maxWidth: 640 }}>
          <li><b>Location</b><span>{SITE.city}, {SITE.countryName}</span></li>
          <li><b>Email</b><span><a href={`mailto:${SITE.email}`}>{SITE.email}</a></span></li>
          {SITE.social.map((u) => <li key={u}><b>Social</b><span><a href={u} rel="me noopener">{u.replace('https://www.', '')}</a></span></li>)}
        </ul>
        <p className="more2 rv"><Link href="/about">More about PNC Padel</Link></p>
      </div>
    </section>
  );
}
