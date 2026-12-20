import { notFound } from 'next/navigation';
import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { Dates } from '@/components/Dates';
import { TOURNAMENTS, getTournament, fullName, tournamentPath } from '@/lib/data';
import { tournamentLd } from '@/lib/schema';

export const generateStaticParams = () => TOURNAMENTS.map((t) => ({ year: String(t.year), slug: t.slug }));
export async function generateMetadata({ params }) {
  const { year, slug } = await params, t = getTournament(year, slug);
  if (!t) return {};
  return { title: `${fullName(t.name)} ${t.year} results`, description: `${fullName(t.name)} ${t.year} in Karachi. Winners ${t.winner}, runners-up ${t.runnerUp}, final score ${t.score}.`, alternates: { canonical: tournamentPath(t) } };
}
export default async function Tournament({ params }) {
  const { year, slug } = await params, t = getTournament(year, slug);
  if (!t) notFound();
  return (
    <SubPage title={`${fullName(t.name)} ${t.year} results`} trail={[['Tournaments', '/tournaments']]} lead={`${t.category} tournament played in Karachi with ${t.teams} teams. The final was won by ${t.winner}.`}>
      <ul className="facts glass pad">
        <li><b>Date</b><span><Dates start={t.start} end={t.end} /></span></li>
        <li><b>Category</b><span>{t.category}</span></li>
        <li><b>Teams</b><span>{t.teams}</span></li>
        <li><b>Winners</b><span>{t.winner}</span></li>
        <li><b>Runners-up</b><span>{t.runnerUp}</span></li>
        <li><b>Final score</b><span>{t.score}</span></li>
      </ul>
      <JsonLd data={tournamentLd(t)} />
    </SubPage>
  );
}
