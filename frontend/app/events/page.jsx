import Link from 'next/link';
import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { EventCard } from '@/components/Cards';
import { getEvents } from '@/lib/events';
import { eventLd } from '@/lib/schema';

// Tournaments are created in the admin portal, so this page is rendered per request (lib/events.js caches).
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Upcoming padel tournaments in Karachi',
  description: 'Upcoming PNC Padel tournaments in Karachi with dates, venue, categories, entry fee and registration deadline.',
  alternates: { canonical: '/events' },
};

export default async function Events() {
  const events = await getEvents();
  const upcoming = events.filter((e) => e.phase !== 'finished');
  const past = events.filter((e) => e.phase === 'finished').reverse();
  return (
    <SubPage title="Upcoming padel tournaments in Karachi" trail={[['Events', '/events']]} lead="Every PNC Padel tournament with dates, venue, categories, entry fee and registration deadline.">
      {upcoming.length
        ? <div className="evs">{upcoming.map((e, i) => <EventCard key={e.slug} e={e} h="h2" i={i} />)}</div>
        : (
          <div className="ev-none glass">
            <h2>No tournament is open right now</h2>
            <p>The next one will be announced here. Create a player account and you will get a notification the moment registration opens.</p>
            <Link className="btn" href="/signup">Create a player account</Link>
          </div>
        )}
      {past.length > 0 && (
        <>
          <h2 className="ev-past-h">Recently finished</h2>
          <div className="evs">{past.slice(0, 6).map((e, i) => <EventCard key={e.slug} e={e} h="h3" i={i} />)}</div>
        </>
      )}
      {upcoming.map((e) => <JsonLd key={e.slug} data={eventLd(e)} />)}
    </SubPage>
  );
}
