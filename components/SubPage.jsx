import Link from 'next/link';
import Header from './Header';
import SiteFooter from './SiteFooter';

export default function SubPage({ title, trail = [], lead, children }) {
  return (
    <>
      <Header />
      <main className="sp">
        <div className="wrap">
          <nav aria-label="Breadcrumb" className="crumb"><Link href="/">Home</Link>{trail.map(([t, h]) => <span key={h}> / <Link href={h}>{t}</Link></span>)}</nav>
          <h1>{title}</h1>
          {lead && <p className="lead">{lead}</p>}
          {children}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
