import Header from './Header';
import SiteFooter from './SiteFooter';

// Shown by the route's loading.jsx while the server fetches tournaments from the backend.
// The title and intro are fixed text, so they show for real; only the data-driven parts are placeholders.
function Shell({ label, title, lead, children }) {
  return (
    <>
      <Header />
      <main className="sp" aria-busy="true">
        <div className="wrap" role="status" aria-live="polite" aria-label={label}>
          <div className="crumb" aria-hidden="true"><span className="sk sk-line sk-line-xs" /></div>
          {title ? <h1>{title}</h1> : <span className="sk sk-h1" aria-hidden="true" />}
          {lead ? <p className="lead">{lead}</p> : (
            <div className="sk-lead" aria-hidden="true"><span className="sk sk-line" /><span className="sk sk-line sk-line-md" /></div>
          )}
          <div aria-hidden="true">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

export function EventCardSkeleton() {
  return (
    <div className="ec glass ec-skel">
      <div className="ec-in">
        <div className="ec-main">
          <div className="ec-top"><span className="sk sk-chip" /></div>
          <span className="sk sk-title" />
          <span className="sk sk-line" />
          <span className="sk sk-line sk-line-md" />
          <div className="ec-acts"><span className="sk sk-btn" style={{ width: 150 }} /><span className="sk sk-btn" style={{ width: 130 }} /></div>
        </div>
        <div className="ec-facts">
          {[0, 1, 2, 3].map((k) => (
            <div key={k}><span className="sk sk-line sk-line-xs" /><span className="sk sk-line sk-line-md" /></div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function EventsSkeleton() {
  return (
    <Shell
      label="Loading tournaments"
      title="Upcoming padel tournaments in Karachi"
      lead="Every PNC Padel tournament with dates, venue, categories, entry fee and registration deadline."
    >
      <div className="evs"><EventCardSkeleton /></div>
    </Shell>
  );
}

export function EventDetailSkeleton() {
  return (
    <Shell label="Loading tournament">
      <div className="ev-detail">
        <div className="glass ev-skel-facts">
          {[0, 1, 2, 3, 4].map((k) => (
            <div key={k}><span className="sk sk-line sk-line-xs" /><span className="sk sk-line sk-line-md" /></div>
          ))}
        </div>
        <div className="ev-cta glass ev-skel-cta">
          <span className="sk sk-line sk-line-xs" />
          <span className="sk sk-title" />
          <span className="sk sk-line" />
          <span className="sk sk-line sk-line-md" />
          <span className="sk sk-btn" style={{ width: 150 }} />
        </div>
      </div>
      <div className="ev-skel-row">
        <span className="sk sk-team" />
        <span className="sk sk-team" />
      </div>
    </Shell>
  );
}
