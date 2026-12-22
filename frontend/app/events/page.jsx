import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { EventCard } from '@/components/Cards';
import { EVENTS } from '@/lib/data';
import { eventLd } from '@/lib/schema';

export const metadata = {
  title: 'Upcoming padel tournaments in Karachi',
  description: 'Upcoming PNC Padel tournaments in Karachi with dates, venue, entry fee, prize money and registration deadline.',
  alternates: { canonical: '/events' },
};
export default function Events() {
  return (
    <SubPage title="Upcoming padel tournaments in Karachi" trail={[['Events', '/events']]} lead="Every upcoming PNC Padel tournament with dates, venue, entry fee and registration deadline.">
      <div className="evs">{EVENTS.map((e) => <EventCard key={e.slug} e={e} h="h2" />)}</div>
      {EVENTS.map((e) => <JsonLd key={e.slug} data={eventLd(e)} />)}
    </SubPage>
  );
}
