export default function DashboardSkeleton({ label = 'Loading your hub' }) {
  return (
    <div className="dsh dsh-skel" role="status" aria-live="polite" aria-busy="true" aria-label={label}>
      <aside className="dsh-side" aria-hidden="true">
        <div className="dsh-side-head">
          <div className="dsh-side-top">
            <span className="sk sk-avatar" />
            <div className="dash-skel-col">
              <span className="sk sk-line sk-line-xs" />
              <span className="sk sk-line sk-line-md" />
            </div>
          </div>
        </div>
        <div className="dsh-nav">
          <span className="sk sk-nav" />
          <span className="sk sk-nav" />
          <span className="sk sk-nav" />
          <span className="sk sk-nav" />
          <span className="sk sk-nav" />
        </div>
      </aside>
      <div className="dsh-main">
        <div className="dsh-toolbar">
          <div className="dash-skel-col" style={{ flex: 1 }}>
            <span className="sk sk-line sk-line-xs" />
            <span className="sk sk-line sk-line-lg" />
          </div>
        </div>
        <div className="dsh-grid">
          <section className="glass dash-panel dash-skel-block">
            <div className="dash-skel-stack">
              <span className="sk sk-card" />
              <span className="sk sk-card" />
              <span className="sk sk-team" />
            </div>
          </section>
          <section className="glass dash-panel dash-skel-block">
            <div className="dash-skel-stack">
              <span className="sk sk-team" />
              <span className="sk sk-team" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export function FormSkeleton({ label = 'Loading form' }) {
  return (
    <div className="rf2 glass auth-card dash-skel-block" role="status" aria-live="polite" aria-busy="true" aria-label={label}>
      <div className="dash-skel-col" style={{ gap: 14 }}>
        <span className="sk sk-line sk-line-lg" />
        <span className="sk sk-line sk-line-md" />
        <span className="sk sk-input" />
        <span className="sk sk-input" />
        <span className="sk sk-input" />
      </div>
    </div>
  );
}
