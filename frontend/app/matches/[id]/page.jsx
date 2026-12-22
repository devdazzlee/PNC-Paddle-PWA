import { notFound } from 'next/navigation';
import Link from 'next/link';
import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { getMatches, PT } from '@/lib/matchData';
import { EVENTS } from '@/lib/data';
import { matchLd } from '@/lib/schema';
import { fmtDay, fmtTime } from '@/lib/format';

export const revalidate = 15;
const find = (id) => getMatches().find((m) => m.id === id);
export const generateStaticParams = () => getMatches().map((m) => ({ id: m.id }));
export async function generateMetadata({ params }) {
  const m = find((await params).id);
  if (!m) return {};
  const ev = EVENTS.find((e) => e.slug === m.event);
  return { title: { absolute: `${m.n[0]} vs ${m.n[1]} | ${ev.name}` }, description: `${m.n[0]} vs ${m.n[1]} on Court ${m.court} at the ${ev.name} in Karachi. Score, status and start time.`, alternates: { canonical: `/matches/${m.id}` } };
}
export default async function Match({ params }) {
  const m = find((await params).id);
  if (!m) notFound();
  const ev = EVENTS.find((e) => e.slug === m.event);
  const status = { live: 'Live', scheduled: 'Scheduled', final: 'Final' }[m.status];
  return (
    <SubPage title={`${m.n[0]} vs ${m.n[1]}`} trail={[['Live', '/live']]} lead={`${ev.name}, Court ${m.court}, ${ev.venue}, Karachi.`}>
      <ul className="facts glass pad">
        <li><b>Status</b><span>{status}</span></li>
        <li><b>Start</b><span><time dateTime={m.start}>{fmtDay(m.start)}, {fmtTime(m.start)}</time></span></li>
        <li><b>Court</b><span>Court {m.court}</span></li>
        <li><b>Event</b><span><Link href={`/events/${ev.slug}`}>{ev.name}</Link></span></li>
        {m.s && <li><b>Score</b><span>{m.n[0]}: {m.s[0]} sets, {m.g[0]} games, {PT[m.p[0]]} points. {m.n[1]}: {m.s[1]} sets, {m.g[1]} games, {PT[m.p[1]]} points.</span></li>}
      </ul>
      <JsonLd data={matchLd(m)} />
    </SubPage>
  );
}
