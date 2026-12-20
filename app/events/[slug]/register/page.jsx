import { notFound } from 'next/navigation';
import SubPage from '@/components/SubPage';
import RegisterForm from '@/components/RegisterForm';
import { Day } from '@/components/Dates';
import { money } from '@/components/Cards';
import { EVENTS, getEvent } from '@/lib/data';

export const generateStaticParams = () => EVENTS.map((e) => ({ slug: e.slug }));
export async function generateMetadata({ params }) {
  const e = getEvent((await params).slug);
  if (!e) return {};
  return { title: `Register for the ${e.name}`, description: `Register your pair for the ${e.name} in Karachi. Entry ${money(e.fee)} per player.`, alternates: { canonical: `/events/${e.slug}/register` } };
}
export default async function Register({ params }) {
  const e = getEvent((await params).slug);
  if (!e) notFound();
  return (
    <SubPage title={`Register for the ${e.name}`} trail={[['Events', '/events'], [e.name, `/events/${e.slug}`]]} lead={`Entry is ${money(e.fee)} per player. Registration closes on ${''}`}>
      <p className="lead" style={{ marginTop: -8 }}>Registration closes on <Day iso={e.deadline} />. Enter your details and your partner&rsquo;s name.</p>
      <RegisterForm slug={e.slug} name={e.name} />
    </SubPage>
  );
}
