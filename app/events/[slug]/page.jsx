import { notFound } from 'next/navigation';
import Link from 'next/link';
import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { Dates, Day } from '@/components/Dates';
import { money } from '@/components/Cards';
import { EVENTS, getEvent } from '@/lib/data';
import { eventLd } from '@/lib/schema';

export const generateStaticParams = () => EVENTS.map((e) => ({ slug: e.slug }));
export async function generateMetadata({ params }) {
  const e = getEvent((await params).slug);
  if (!e) return {};
  return { title: e.name, description: `${e.name} in Karachi at ${e.venue}. Entry ${money(e.fee)} per player. Dates, venue and how to register.`, alternates: { canonical: `/events/${e.slug}` } };
}
export default async function Event({ params }) {
  const e = getEvent((await params).slug);
  if (!e) notFound();
  return (
    <SubPage title={e.name} trail={[['Events', '/events']]} lead={e.summary}>
      <ul className="facts glass pad">
        <li><b>Dates</b><span><Dates start={e.start} end={e.end} /></span></li>
        <li><b>Venue</b><span>{e.venue}, Karachi</span></li>
        <li><b>Entry fee</b><span>{money(e.fee)} per player</span></li>
        <li><b>Prize money</b><span>{e.prize ? money(e.prize) : 'To be announced'}</span></li>
        <li><b>Register by</b><span><Day iso={e.deadline} /></span></li>
      </ul>
      <p style={{ marginTop: 28 }}><Link className="btn" href={`/events/${e.slug}/register`}>Register for the {e.name}</Link></p>
      <JsonLd data={eventLd(e)} />
    </SubPage>
  );
}
