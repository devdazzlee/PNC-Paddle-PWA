import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { HighlightCard } from '@/components/Cards';
import { HIGHLIGHTS, TOURNAMENTS } from '@/lib/data';
import { videoLd } from '@/lib/schema';

export const metadata = {
  title: 'Padel match highlights from Karachi',
  description: 'Watch the best rallies and moments from PNC Padel tournaments in Karachi.',
  alternates: { canonical: '/highlights' },
};
export default function Highlights() {
  return (
    <SubPage title="Padel match highlights" trail={[['Highlights', '/highlights']]} lead="The best rallies and moments from PNC Padel tournaments in Karachi.">
      <div className="hls">{HIGHLIGHTS.map((v, i) => <HighlightCard key={v.slug} v={v} i={i} h="h2" tournament={TOURNAMENTS.find((t) => t.slug === v.tournament)} />)}</div>
      {HIGHLIGHTS.filter((v) => v.embedUrl || v.src).map((v) => <JsonLd key={v.slug} data={videoLd(v)} />)}
    </SubPage>
  );
}
