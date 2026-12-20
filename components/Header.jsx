/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { nextEvent } from '@/lib/data';

export default function Header() {
  const e = nextEvent();
  return (
    <nav aria-label="Main">
      <div className="wrap">
        <Link className="logo" href="/" aria-label="PNC Padel home"><img className="lgm" src="/pnc-logo.svg" alt="" width="52" height="42" />PNC PADEL</Link>
        <div className="nl">
          <Link href="/live">Live</Link><Link href="/events">Events</Link><Link href="/tournaments">Tournaments</Link>
          <Link href="/highlights">Highlights</Link><Link href="/winners">Winners</Link><Link href="/about">About</Link>
        </div>
        <Link className="btn o" href={`/events/${e.slug}/register`}>Register</Link>
      </div>
    </nav>
  );
}
