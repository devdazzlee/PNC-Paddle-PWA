import SubPage from '@/components/SubPage';
import JsonLd from '@/components/JsonLd';
import { SITE } from '@/lib/site';
import { orgGraph } from '@/lib/schema';

export const metadata = {
  title: 'About PNC Padel',
  description: 'PNC Padel is a padel club and tournament organiser in Karachi, Pakistan. Contact details and facts about the club.',
  alternates: { canonical: '/about' },
};
export default function About() {
  return (
    <SubPage title="About PNC Padel" trail={[['About', '/about']]} lead={`PNC Padel is a padel club and tournament organiser based in ${SITE.city}, ${SITE.countryName}. It runs open tournaments for players of every level, with live scores and full results published online.`}>
      <ul className="facts glass pad">
        <li><b>Location</b><span>{SITE.city}, {SITE.countryName}</span></li>
        <li><b>Email</b><span><a href={`mailto:${SITE.email}`}>{SITE.email}</a></span></li>
        {SITE.social.map((u) => <li key={u}><b>Social</b><span><a href={u} rel="me noopener">{u.replace('https://www.', '')}</a></span></li>)}
      </ul>
      <JsonLd data={orgGraph()} />
    </SubPage>
  );
}
