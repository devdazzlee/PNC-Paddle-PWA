import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { TournamentCard } from '@/components/Cards';
import { TOURNAMENTS } from '@/lib/data';
import { pastList } from '@/lib/schema';

export const metadata = {
  title: 'Past padel tournaments and results in Karachi',
  description: 'Results of every past PNC Padel tournament in Karachi: dates, number of teams, winners, runners-up and final scores.',
  alternates: { canonical: '/tournaments' },
};
export default function Tournaments() {
  return (
    <SubPage title="Past padel tournaments and results" trail={[['Tournaments', '/tournaments']]} lead={`PNC Padel has run ${TOURNAMENTS.length} tournaments in Karachi. Each card links to the full results.`}>
      <div className="tcs">{TOURNAMENTS.map((t, i) => <TournamentCard key={t.slug + t.year} t={t} i={i} h="h2" />)}</div>
      <JsonLd data={pastList()} />
    </SubPage>
  );
}
