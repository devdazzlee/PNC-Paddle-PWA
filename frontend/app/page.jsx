import JsonLd from '@/components/JsonLd';
import Header from '@/components/Header';
import Intro from '@/components/Intro';
import Enhance from '@/components/Enhance';
import SiteFooter from '@/components/SiteFooter';
import { Hero, LiveBlock, UpcomingBlock, HighlightsBlock, PastBlock, WinnersBlock, AboutBlock } from '@/components/blocks';
import { EVENTS, HIGHLIGHTS } from '@/lib/data';
import { getMatches } from '@/lib/matchData';
import { orgGraph, eventLd, matchLd, videoLd, pastList, winnersList } from '@/lib/schema';

export const revalidate = 30; // short edge cache, so a crawler spike never hits the scoring database

export default function Home() {
  const matches = getMatches();
  const live = matches.filter((m) => m.status === 'live');
  const shown = live.length ? live : matches.filter((m) => m.status === 'scheduled').slice(0, 3);
  return (
    <>
      <Intro />
      <div id="vig" />
      <Header />
      <main>
        <Hero />
        <LiveBlock />
        <UpcomingBlock />
        <HighlightsBlock />
        <PastBlock />
        <WinnersBlock />
        <AboutBlock />
      </main>
      <SiteFooter />
      <Enhance />
      <JsonLd data={orgGraph()} />
      {shown.map((m) => <JsonLd key={m.id} data={matchLd(m)} />)}
      {EVENTS.map((e) => <JsonLd key={e.slug} data={eventLd(e)} />)}
      {HIGHLIGHTS.filter((v) => v.embedUrl || v.src).map((v) => <JsonLd key={v.slug} data={videoLd(v)} />)}
      <JsonLd data={pastList()} />
      <JsonLd data={winnersList()} />
    </>
  );
}
