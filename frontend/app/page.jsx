import JsonLd from '@/components/JsonLd';
import Header from '@/components/Header';
import Intro from '@/components/Intro';
import Enhance from '@/components/Enhance';
import SiteFooter from '@/components/SiteFooter';
import { Hero, LiveBlock, UpcomingBlock, HighlightsBlock, PastBlock, WinnersBlock, AboutBlock } from '@/components/blocks';
import { HIGHLIGHTS } from '@/lib/data';
import { getEvents, nextEventOf } from '@/lib/events';
import { getMatches } from '@/lib/matchData';
import { orgGraph, eventLd, matchLd, videoLd, pastList, winnersList } from '@/lib/schema';

// Rendered per request: tournaments come from the backend through a short shared cache (lib/events.js),
// so a crawler spike still costs the backend one request every 20 seconds.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const events = await getEvents();
  const matches = getMatches();
  const live = matches.filter((m) => m.status === 'live');
  const shown = live.length ? live : matches.filter((m) => m.status === 'scheduled').slice(0, 3);
  return (
    <>
      <Intro />
      <div id="vig" />
      <Header />
      <main>
        <Hero event={nextEventOf(events)} />
        <LiveBlock />
        <UpcomingBlock events={events} />
        <HighlightsBlock />
        <PastBlock />
        <WinnersBlock />
        <AboutBlock />
      </main>
      <SiteFooter />
      <Enhance />
      <JsonLd data={orgGraph()} />
      {shown.map((m) => <JsonLd key={m.id} data={matchLd(m)} />)}
      {events.filter((e) => e.phase !== 'finished').map((e) => <JsonLd key={e.slug} data={eventLd(e)} />)}
      {HIGHLIGHTS.filter((v) => v.embedUrl || v.src).map((v) => <JsonLd key={v.slug} data={videoLd(v)} />)}
      <JsonLd data={pastList()} />
      <JsonLd data={winnersList()} />
    </>
  );
}
