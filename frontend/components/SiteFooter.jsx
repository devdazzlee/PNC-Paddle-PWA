/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { SITE } from '@/lib/site';

const LINKS = [
  ['/live', 'Live scores'],
  ['/events', 'Events'],
  ['/tournaments', 'Tournaments'],
  ['/highlights', 'Highlights'],
  ['/winners', 'Winners'],
  ['/about', 'About'],
  ['/install', 'Install app'],
  ['/privacy', 'Privacy'],
  ['/terms', 'Terms'],
];

export default function SiteFooter() {
  return (
    <footer className="ft">
      <div className="wrap">
        <div className="ft-main">
          <div className="ft-brand">
            <Link className="ft-logo" href="/" aria-label="PNC Padel home">
              <img className="lgm" src="/pnc-logo.svg" alt="" width="52" height="42" />
              <span>PNC PADEL</span>
            </Link>
            <p>Padel tournaments in {SITE.city}. Live scores, registration, highlights and results.</p>
            <a className="ft-mail" href={`mailto:${SITE.email}`}>{SITE.email}</a>
          </div>
          <div className="ft-next">
            <p className="ft-k">Play with us</p>
            <p>Create a player account, then enter tournaments with your pair.</p>
            <Link className="btn on" href="/events">Upcoming events</Link>
          </div>
        </div>
        <nav aria-label="Footer" className="ft-links">
          {LINKS.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        </nav>
        <div className="ft-base">
          <span>© 2026 PNC Padel</span>
          <span>{SITE.city}, {SITE.countryName}</span>
        </div>
      </div>
    </footer>
  );
}
