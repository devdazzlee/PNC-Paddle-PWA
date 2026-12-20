/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { SITE } from '@/lib/site';

export default function SiteFooter() {
  return (
    <footer>
      <div className="wrap fcols">
        <span className="fb"><img className="lgm" src="/pnc-logo.svg" alt="PNC Padel logo" width="52" height="42" />PNC Padel, {SITE.city}, {SITE.countryName}</span>
        <nav aria-label="Footer" className="fl">
          <Link href="/live">Live padel scores</Link><Link href="/events">Upcoming events</Link><Link href="/tournaments">Past tournaments</Link>
          <Link href="/highlights">Highlights</Link><Link href="/winners">Winners</Link><Link href="/about">About PNC Padel</Link>
        </nav>
        <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
      </div>
    </footer>
  );
}
