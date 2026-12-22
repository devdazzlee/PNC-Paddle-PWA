/* eslint-disable @next/next/no-img-element */
'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import HeaderAuth from './HeaderAuth';
import { useAuth } from './AuthProvider';

export default function Header() {
  const { status } = useAuth();
  // Solid background once the page scrolls, so content never shows through the bar.
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav aria-label="Main" data-scrolled={scrolled ? '' : undefined}>
      <div className="wrap">
        <Link className="logo" href="/" aria-label="PNC Padel home"><img className="lgm" src="/pnc-logo.svg" alt="" width="52" height="42" />PNC PADEL</Link>
        <div className="nl">
          <Link href="/live">Live</Link><Link href="/events">Events</Link><Link href="/tournaments">Tournaments</Link>
          <Link href="/highlights">Highlights</Link><Link href="/winners">Winners</Link><Link href="/about">About</Link>
        </div>
        <div className="nav-actions">
          <HeaderAuth />
          {status === 'loading' ? (
            <span className="sk sk-btn sk-btn-register" aria-hidden="true" />
          ) : null}
          {status === 'unauthenticated' || status === 'error' ? (
            <Link className="btn on" href="/signup">Sign up</Link>
          ) : null}
        </div>
      </div>
    </nav>
  );
}
