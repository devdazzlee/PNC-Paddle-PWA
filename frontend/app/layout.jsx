import { Big_Shoulders, Inter_Tight } from 'next/font/google';
import './globals.css';
import { SITE, TITLE, DESC, robotsMeta } from '@/lib/site';
import AuthShell from '@/components/AuthShell';

// Big Shoulders Display is now part of the variable family "Big Shoulders" on Google Fonts
const display = Big_Shoulders({ subsets: ['latin'], axes: ['opsz'], variable: '--font-display', display: 'swap' });
const body = Inter_Tight({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: TITLE, template: '%s | PNC Padel' },
  description: DESC,
  alternates: { canonical: SITE.url + '/' },
  robots: robotsMeta(),
  applicationName: 'PNC Padel',
  appleWebApp: { capable: true, title: 'PNC Padel', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180' }],
  },
  openGraph: { title: TITLE, description: DESC, type: 'website', url: SITE.url + '/', siteName: 'PNC Padel', locale: 'en_PK' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#050913' };

// Runs before first paint. Humans with motion allowed get the "anim" class (intro, reveals).
// Bots, reduced motion and no-JS visitors get the plain page at once.
// "fx3d" is skipped only for Data Saver or a very slow link. Chrome often reports "3g"
// on an otherwise normal connection, and that estimate can change between reloads.
const GATE = `(function(){try{var d=document.documentElement,n=navigator,c=n.connection||{};
var bot=/bot|crawl|spider|slurp|lighthouse|headless|gpt|claude|perplexity|gemini|preview/i.test(n.userAgent)||n.webdriver;
var rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
var et=c.effectiveType||'';
var slow=!!c.saveData||et==='slow-2g'||et==='2g';
if(!bot&&!rm){d.classList.add('anim');if(!slow)d.classList.add('fx3d')}}catch(e){}})()`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: GATE }} /></head>
      <body><AuthShell>{children}</AuthShell></body>
    </html>
  );
}
