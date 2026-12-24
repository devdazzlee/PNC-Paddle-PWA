import { notFound } from 'next/navigation';
import Link from 'next/link';
import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { Dates, Day } from '@/components/Dates';
import { money, feeText, registerHref } from '@/components/Cards';
import { ScheduleByDay, StandingsTable } from '@/components/EventSchedule';
import { getEventDetail } from '@/lib/events';
import { PHASE_LABEL } from '@/lib/eventInfo';
import { eventLd } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  const detail = await getEventDetail((await params).slug);
  if (!detail) return { title: 'Tournament not found', robots: { index: false } };
  const e = detail.event;
  return {
    title: e.name,
    description: `${e.name} in Karachi${e.venue ? ` at ${e.venue}` : ''}. Entry ${feeText(e)}. Dates, categories, schedule and how to register.`,
    alternates: { canonical: `/events/${e.slug}` },
  };
}

function spotsText(category) {
  if (category.maxTeams === null || category.maxTeams === undefined) return `${category.teams} ${category.teams === 1 ? 'pair' : 'pairs'} confirmed`;
  if (category.spotsLeft === 0) return `Full · ${category.teams} pairs`;
  return `${category.spotsLeft} of ${category.maxTeams} spots left`;
}

export default async function Event({ params }) {
  const detail = await getEventDetail((await params).slug);
  if (!detail) notFound();
  const { event: e, matches, standings } = detail;
  const open = e.phase === 'open';
  const tables = standings.filter((group) => group.rows.some((row) => row.played > 0));
  return (
    <SubPage title={e.name} trail={[['Events', '/events'], [e.name, `/events/${e.slug}`]]} lead={e.summary}>
      {e.phase === 'cancelled' && (
        <p className="ev-notice" role="status">This tournament has been cancelled. Players who paid will be contacted about refunds.</p>
      )}
      <div className="ev-detail">
        <ul className="facts glass pad">
          <li><b>Status</b><span><span className={`ec-phase ${e.phase}`}>{PHASE_LABEL[e.phase] || 'Coming up'}</span></span></li>
          <li><b>Dates</b><span><Dates start={e.start} end={e.end} /></span></li>
          <li><b>Venue</b><span>{[e.venue, e.city || 'Karachi'].filter(Boolean).join(', ')}</span></li>
          <li><b>Entry fee</b><span>{feeText(e)}</span></li>
          <li><b>Prize money</b><span>{e.prize ? money(e.prize) : 'To be announced'}</span></li>
          {e.deadline && <li><b>Register by</b><span><Day iso={e.deadline} /></span></li>}
        </ul>

        <aside className="ev-cta glass">
          <p className="rk">{open ? 'Registration is open' : PHASE_LABEL[e.phase]}</p>
          <h2>{open ? 'Enter with your partner' : e.phase === 'live' ? 'The tournament is on' : 'Entries are closed'}</h2>
          <p>
            {open
              ? 'Sign in, pick your category and invite your partner. Once they accept, upload the payment screenshot and the admin confirms your place.'
              : e.phase === 'live' ? 'Follow the schedule and results below. They update as each match finishes.'
                : 'See the schedule and results below.'}
          </p>
          {open && <Link className="btn" href={registerHref(e)}>Register now</Link>}
        </aside>
      </div>

      {e.categories.length > 0 && (
        <section className="ev-sec" aria-labelledby="h-cats">
          <h2 id="h-cats">Categories</h2>
          <ul className="ev-cats">
            {e.categories.map((category) => (
              <li key={category.key} className={`glass${category.spotsLeft === 0 ? ' full' : ''}`}>
                <b>{category.label}</b>
                <span><strong>{money(category.fee)}</strong> per player<br />{money(category.fee * 2)} per pair</span>
                <small>{spotsText(category)}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(e.description || e.rules) && (
        <section className="ev-sec ev-text" aria-labelledby="h-about">
          <h2 id="h-about">About the tournament</h2>
          {e.description && <div className="ev-prose">{e.description}</div>}
          {e.rules && (<><h3>Rules</h3><div className="ev-prose">{e.rules}</div></>)}
        </section>
      )}

      <section className="ev-sec" aria-labelledby="h-sch">
        <h2 id="h-sch">Schedule</h2>
        <ScheduleByDay matches={matches} />
      </section>

      {tables.length > 0 && (
        <section className="ev-sec" aria-labelledby="h-stn">
          <h2 id="h-stn">Standings</h2>
          <div className="stn-grid">{tables.map((group) => <StandingsTable key={group.category} group={group} />)}</div>
        </section>
      )}

      <JsonLd data={eventLd(e)} />
    </SubPage>
  );
}
