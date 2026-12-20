import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { WinnersTable } from '@/components/blocks';
import { winnersList } from '@/lib/schema';

export const metadata = {
  title: 'PNC Padel tournament winners',
  description: 'Every PNC Padel tournament winner and runner-up in Karachi, listed by tournament with the final score.',
  alternates: { canonical: '/winners' },
};
export default function Winners() {
  return (
    <SubPage title="Tournament winners" trail={[['Winners', '/winners']]} lead="Every PNC Padel tournament winner and runner-up, listed by tournament.">
      <WinnersTable />
      <JsonLd data={winnersList()} />
    </SubPage>
  );
}
