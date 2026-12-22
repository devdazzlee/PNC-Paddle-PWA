import SubPage from '@/components/SubPage';
import LiveCards from '@/components/LiveCards';
import JsonLd from '@/components/JsonLd';
import { getMatches } from '@/lib/matchData';
import { matchLd } from '@/lib/schema';

export const revalidate = 15;
export const metadata = {
  title: 'Live padel scores in Karachi',
  description: 'Live scores from every PNC Padel court in Karachi, plus the next scheduled matches with date and time.',
  alternates: { canonical: '/live' },
};
export default function Live() {
  return (
    <SubPage title="Live padel scores" trail={[['Live', '/live']]} lead="Live scores from every court, updated as points are played. When no match is on, the next scheduled matches are listed below.">
      <LiveCards all />
      {getMatches().map((m) => <JsonLd key={m.id} data={matchLd(m)} />)}
    </SubPage>
  );
}
