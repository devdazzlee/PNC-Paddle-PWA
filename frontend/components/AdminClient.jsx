'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getEvent } from '@/lib/data';
import { timeAgo } from '@/lib/format';
import { money } from '@/components/Cards';
import {
  ensurePushSubscription,
  friendlyPushError,
  pushSupported,
  requestNotificationPermission,
  showLocalNotification,
} from '@/lib/pwa';
import { AuthCard } from './AuthPage';
import Icon from './DashIcon';
import Loader, { LoaderInline } from './Loader';
import PasswordField from './PasswordField';

const UNREACHABLE = "We can't reach the server right now. Please try again in a minute.";
const PUSH = { saveUrl: '/api/admin/push/subscribe', syncKey: 'pnc-admin-push-synced' };

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'payments', label: 'Payments', icon: 'card' },
  { id: 'teams', label: 'Teams', icon: 'users' },
  { id: 'alerts', label: 'Notifications', icon: 'bell' },
  { id: 'broadcast', label: 'Message players', icon: 'send' },
];

const FILTERS = [
  { id: 'all', label: 'All pairs' },
  { id: 'awaiting_payment', label: 'Waiting for payment' },
  { id: 'awaiting_approval', label: 'To review' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'invites', label: 'Open invites' },
];

const STATUS = {
  awaiting_partner: { label: 'Invite open', tone: '' },
  awaiting_payment: { label: 'Waiting for payment', tone: 'open' },
  awaiting_approval: { label: 'To review', tone: 'on' },
  approved: { label: 'Approved', tone: 'on' },
  rejected: { label: 'Payment rejected', tone: 'no' },
};

async function getJson(url, options) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

function LoginCard({ onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter the admin email and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { response, data } = await getJson('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (!response.ok) {
        setError(data.error || 'Login failed.');
        return;
      }
      setPassword('');
      onDone();
    } catch {
      setError(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <AuthCard as="form" title="Admin" subtitle="Review payments and approve teams." onSubmit={submit} noValidate>
        <label htmlFor="admin-email">Email</label>
        <input
          id="admin-email"
          type="email"
          autoComplete="username"
          placeholder="admin@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <label htmlFor="admin-pass">Password</label>
        <PasswordField
          id="admin-pass"
          name="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
        />
        {error ? <p role="alert" className="err" style={{ marginTop: 8 }}>{error}</p> : null}
        <button className="btn on" type="submit" disabled={busy}>
          {busy ? <LoaderInline label="Checking" /> : 'Log in'}
        </button>
      </AuthCard>
    </main>
  );
}

function Contact({ label, player }) {
  if (!player) return null;
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <b>{player.name}</b>
        <span>
          {player.phone ? <a href={`tel:${player.phone}`}>{player.phone}</a> : null}
          {player.phone && player.email ? ' · ' : null}
          {player.email ? <a href={`mailto:${player.email}`}>{player.email}</a> : null}
        </span>
      </dd>
    </div>
  );
}

// One team, with its payment screenshot and the approve / reject buttons when it waits for review.
function TeamCard({ team, busyId, onReview }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const event = getEvent(team.eventSlug);
  const fee = event?.fee || 0;
  const status = STATUS[team.status] || { label: team.status, tone: '' };
  const toReview = team.status === 'awaiting_approval';
  const busy = busyId.endsWith(`-${team.id}`);

  return (
    <article className={`glass adm-card${toReview ? ' is-review' : ''}`}>
      <div className="adm-card-top">
        <div>
          <strong>{team.captain?.name} &amp; {team.partner?.name}</strong>
          <span>{event?.name || team.eventSlug} · {team.categoryLabel}</span>
        </div>
        <span className={`dash-badge ${status.tone}`}>{status.label}</span>
      </div>

      <div className={`adm-card-body${team.paymentScreenshot ? '' : ' no-shot'}`}>
        {team.paymentScreenshot ? (
          <a className="adm-shot" href={`/api/uploads/${team.paymentScreenshot}`} target="_blank" rel="noopener">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/uploads/${team.paymentScreenshot}`} alt={`Payment screenshot from ${team.captain?.name}`} loading="lazy" />
            <span>Open full size</span>
          </a>
        ) : null}
        <dl className="adm-facts">
          <Contact label="Sent the invite and pays" player={team.captain} />
          <Contact label="Partner" player={team.partner} />
          {fee ? (
            <div>
              <dt>Amount due</dt>
              <dd><b>{money(fee * 2)}</b><span>{money(fee)} × 2 players</span></dd>
            </div>
          ) : null}
          {team.paymentSubmittedAt ? (
            <div>
              <dt>Payment sent</dt>
              <dd><b>{timeAgo(team.paymentSubmittedAt)}</b></dd>
            </div>
          ) : null}
          {team.paymentNote ? (
            <div>
              <dt>Player&apos;s note</dt>
              <dd><b>{team.paymentNote}</b></dd>
            </div>
          ) : null}
          {team.adminNote ? (
            <div>
              <dt>Rejection reason</dt>
              <dd><b>{team.adminNote}</b></dd>
            </div>
          ) : null}
        </dl>
      </div>

      {toReview ? (
        rejecting ? (
          <form
            className="adm-reject"
            onSubmit={(e) => {
              e.preventDefault();
              onReview(team, 'rejected', reason.trim());
            }}
          >
            <label htmlFor={`reason-${team.id}`}>Why is the payment rejected? Both players see this.</label>
            <textarea
              id={`reason-${team.id}`}
              rows={2}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Amount is short, or the screenshot is unclear"
            />
            <div className="dash-invite-actions">
              <button className="btn warn" type="submit" disabled={!!busyId}>
                {busyId === `rejected-${team.id}` ? <LoaderInline label="Rejecting" /> : 'Reject payment'}
              </button>
              <button className="btn o" type="button" disabled={busy} onClick={() => setRejecting(false)}>Back</button>
            </div>
          </form>
        ) : (
          <div className="dash-invite-actions adm-actions">
            <button className="btn on" type="button" disabled={!!busyId} onClick={() => onReview(team, 'approved')}>
              {busyId === `approved-${team.id}` ? <LoaderInline label="Approving" /> : 'Approve team'}
            </button>
            <button className="btn o" type="button" disabled={!!busyId} onClick={() => setRejecting(true)}>
              Reject payment
            </button>
          </div>
        )
      ) : null}
    </article>
  );
}

function Portal({ onLoggedOut }) {
  const [section, setSection] = useState('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [summary, setSummary] = useState(null);
  const [notes, setNotes] = useState([]);
  const [unread, setUnread] = useState(0);
  const [reviewQueue, setReviewQueue] = useState([]);
  const [filter, setFilter] = useState('all');
  const [teams, setTeams] = useState([]);
  const [teamsLoading, setTeamsLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState('');
  const [flash, setFlash] = useState('');
  const [error, setError] = useState('');
  const [liveAlert, setLiveAlert] = useState(null);
  const [notifyState, setNotifyState] = useState('idle');
  const [loggingOut, setLoggingOut] = useState(false);
  const [broadcast, setBroadcast] = useState({ title: '', body: '' });
  const [sending, setSending] = useState(false);
  const seen = useRef(null);

  const handle401 = useCallback((response) => {
    if (response.status === 401) {
      onLoggedOut('Your admin session ended. Log in again.');
      return true;
    }
    return false;
  }, [onLoggedOut]);

  // Counts, the inbox and the payments waiting for review, refreshed every 20 seconds.
  const refresh = useCallback(async () => {
    const [sum, inbox, queue] = await Promise.all([
      getJson('/api/admin/summary'),
      getJson('/api/admin/notifications'),
      getJson('/api/admin/teams?status=awaiting_approval'),
    ]);
    if (handle401(sum.response) || handle401(inbox.response) || handle401(queue.response)) return;
    if (!sum.response.ok) throw new Error(sum.data.error || UNREACHABLE);
    setSummary(sum.data.counts || null);
    const list = inbox.data.notifications || [];
    if (seen.current) {
      const fresh = list.find((note) => !seen.current.has(note.id));
      if (fresh) {
        setLiveAlert(fresh);
        if (document.visibilityState === 'hidden') {
          showLocalNotification(fresh.title, fresh.body, `admin-${fresh.type}-${fresh.id}`, '/admin').catch(() => {});
        }
      }
    }
    seen.current = new Set(list.map((note) => note.id));
    setNotes(list);
    setUnread(inbox.data.unread || 0);
    setReviewQueue(queue.data.teams || []);
  }, [handle401]);

  const loadTeams = useCallback(async (next) => {
    setTeamsLoading(true);
    try {
      const { response, data } = await getJson(`/api/admin/teams?status=${encodeURIComponent(next)}`);
      if (handle401(response)) return;
      if (!response.ok) {
        setError(data.error || UNREACHABLE);
        return;
      }
      setTeams(data.teams || []);
    } catch {
      setError(UNREACHABLE);
    } finally {
      setTeamsLoading(false);
    }
  }, [handle401]);

  useEffect(() => {
    refresh().catch((e) => setError(e.message || UNREACHABLE));
    const timer = setInterval(() => { refresh().catch(() => {}); }, 20000);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (!pushSupported()) return;
    if (Notification.permission === 'granted') {
      setNotifyState('on');
      // Keeps this browser on the admin alert list (saved once per browser session).
      ensurePushSubscription(PUSH).catch(() => {});
    } else if (Notification.permission === 'denied') setNotifyState('blocked');
  }, []);

  useEffect(() => {
    if (section === 'teams') loadTeams(filter);
  }, [section, filter, loadTeams]);

  function go(id) {
    setSection(id);
    setMenuOpen(false);
    setError('');
  }

  async function review(team, decision, note) {
    setBusyId(`${decision}-${team.id}`);
    setError('');
    setFlash('');
    try {
      const { response, data } = await getJson(`/api/admin/teams/${team.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(note ? { decision, note } : { decision }),
      });
      if (handle401(response)) return;
      if (!response.ok) {
        setError(data.error || 'Could not save the review.');
        return;
      }
      const names = `${team.captain?.name} & ${team.partner?.name}`;
      setFlash(decision === 'approved'
        ? `${names} approved. Both players have been told.`
        : `Payment rejected. ${team.captain?.name} has been asked to upload it again.`);
      setReviewQueue((rows) => rows.filter((row) => row.id !== team.id));
      setTeams((rows) => rows.map((row) => (row.id === team.id ? data.team || row : row)));
      refresh().catch(() => {});
    } catch {
      setError(UNREACHABLE);
    } finally {
      setBusyId('');
    }
  }

  async function markRead() {
    const { response } = await getJson('/api/admin/notifications/read', { method: 'POST' });
    if (handle401(response)) return;
    setUnread(0);
    setNotes((rows) => rows.map((note) => ({ ...note, readAt: note.readAt || new Date().toISOString() })));
  }

  async function enableAlerts() {
    setNotifyState('busy');
    setError('');
    try {
      const permission = await requestNotificationPermission();
      if (permission === 'denied') {
        setNotifyState('blocked');
        return;
      }
      if (permission !== 'granted') {
        setNotifyState('idle');
        return;
      }
      setNotifyState('on');
      setFlash("Alerts are on. You'll get a notification on this device when a payment comes in.");
      ensurePushSubscription({ ...PUSH, force: true }).catch((e) => {
        setFlash('');
        setNotifyState('idle');
        setError(friendlyPushError(e));
      });
    } catch (e) {
      setNotifyState('idle');
      setError(friendlyPushError(e));
    }
  }

  async function sendBroadcast(e) {
    e.preventDefault();
    if (!broadcast.body.trim()) {
      setError('Write the message first.');
      return;
    }
    setSending(true);
    setError('');
    setFlash('');
    try {
      const { response, data } = await getJson('/api/admin/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: broadcast.title.trim(), body: broadcast.body.trim() }),
      });
      if (handle401(response)) return;
      if (!response.ok) {
        setError(data.error || 'Could not send the message.');
        return;
      }
      setBroadcast({ title: '', body: '' });
      setFlash(`Sent to ${data.players} ${data.players === 1 ? 'player' : 'players'}${data.pushSent ? `, ${data.pushSent} on their phones` : ''}.`);
    } catch {
      setError(UNREACHABLE);
    } finally {
      setSending(false);
    }
  }

  async function logout() {
    setLoggingOut(true);
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    onLoggedOut('');
  }

  const counts = summary || {};
  const toReview = counts.toReview ?? reviewQueue.length;
  const current = NAV.find((item) => item.id === section) || NAV[0];
  const q = query.trim().toLowerCase();
  const shown = q
    ? teams.filter((team) => [team.captain?.name, team.partner?.name, team.captain?.phone, team.partner?.phone]
      .some((value) => String(value || '').toLowerCase().includes(q)))
    : teams;

  return (
    <div className={`dsh adm ${menuOpen ? 'is-open' : ''}`}>
      <button type="button" className="dsh-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} />

      <aside className="dsh-side" aria-label="Admin menu">
        <div className="dsh-side-head">
          <div className="dsh-side-top">
            <div className="dash-avatar" aria-hidden="true">AD</div>
            <div className="dsh-side-user">
              <p className="rk">PNC Padel</p>
              <strong>Admin</strong>
            </div>
          </div>
          <button type="button" className="dsh-close" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <Icon name="close" />
            <span>Close</span>
          </button>
        </div>
        <nav className="dsh-nav">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`dsh-nav-btn ${section === item.id ? 'is-active' : ''}`}
              onClick={() => go(item.id)}
            >
              <span className="dsh-nav-label">
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </span>
              {item.id === 'payments' && toReview > 0 ? <em>{toReview}</em> : null}
              {item.id === 'alerts' && unread > 0 ? <em>{unread}</em> : null}
            </button>
          ))}
        </nav>
        <div className="dsh-side-foot">
          <Link href="/" className="dsh-side-link">
            <Icon name="back" />
            <span>Back to site</span>
          </Link>
          <button type="button" className="btn o dsh-logout" onClick={logout} disabled={loggingOut}>
            {loggingOut ? <LoaderInline label="Logging out" /> : (
              <>
                <Icon name="logout" />
                <span>Logout</span>
              </>
            )}
          </button>
        </div>
      </aside>

      <div className="dsh-main">
        <div className="dsh-toolbar">
          <button type="button" className="btn o dsh-menu" onClick={() => setMenuOpen(true)} aria-expanded={menuOpen} aria-label="Open menu">
            <Icon name="menu" />
            <span>Menu</span>
          </button>
          <div className="dsh-toolbar-title">
            <p className="rk">Admin</p>
            <h1>{current.label}</h1>
          </div>
          <div className="dsh-stats">
            <span><b>{toReview}</b> to review</span>
            <span><b>{counts.approved ?? 0}</b> approved</span>
            <span><b>{counts.players ?? 0}</b> players</span>
          </div>
        </div>

        {flash ? <p className="ok dash-flash" role="status">{flash}</p> : null}
        {error ? <p className="err dash-flash" role="alert">{error}</p> : null}
        {liveAlert ? (
          <div className="dash-live-alert" role="alertdialog" aria-live="assertive">
            <div>
              <strong>{liveAlert.title}</strong>
              <span>{liveAlert.body}</span>
            </div>
            <div className="dash-invite-actions">
              <button
                type="button"
                className="btn on"
                onClick={() => {
                  go(liveAlert.type === 'payment_submitted' ? 'payments' : 'alerts');
                  setLiveAlert(null);
                }}
              >
                {liveAlert.type === 'payment_submitted' ? 'Review payment' : 'Open'}
              </button>
              <button type="button" className="btn o" onClick={() => setLiveAlert(null)}>Dismiss</button>
            </div>
          </div>
        ) : null}

        {!summary && !error ? <Loader label="Loading the admin portal" size="md" /> : null}

        {summary && section === 'overview' ? (
          <div className="dsh-grid">
            <dl className="adm-stats">
              {[
                ['To review', toReview, 'payments', 'is-hot'],
                ['Waiting for payment', counts.awaitingPayment, 'teams'],
                ['Approved teams', counts.approved, 'teams'],
                ['Payment rejected', counts.rejected, 'teams'],
                ['Open invites', counts.invites, 'teams'],
                ['Players', counts.players],
              ].map(([label, value, target, hot]) => (
                <div key={label} className={value && hot ? hot : ''}>
                  <dt>{label}</dt>
                  <dd>{value ?? 0}</dd>
                  {target ? (
                    <button
                      type="button"
                      className="dash-link-btn"
                      onClick={() => {
                        if (target === 'teams') {
                          setFilter({
                            'Waiting for payment': 'awaiting_payment',
                            'Approved teams': 'approved',
                            'Payment rejected': 'rejected',
                            'Open invites': 'invites',
                          }[label] || 'all');
                        }
                        go(target);
                      }}
                    >
                      View
                    </button>
                  ) : null}
                </div>
              ))}
            </dl>

            <section className="glass dash-panel">
              <div className="dash-panel-head">
                <div>
                  <p className="rk">Payments</p>
                  <h3>{toReview ? `${toReview} waiting for review` : 'Nothing to review'}</h3>
                </div>
                {toReview ? <button type="button" className="btn on" onClick={() => go('payments')}>Review now</button> : null}
              </div>
              {reviewQueue.length ? (
                <ul className="dash-regs">
                  {reviewQueue.slice(0, 4).map((team) => (
                    <li key={team.id}>
                      <div className="dash-reg-main">
                        <strong>{team.captain?.name} &amp; {team.partner?.name}</strong>
                        <span>{getEvent(team.eventSlug)?.name || team.eventSlug} · {team.categoryLabel} · sent {timeAgo(team.paymentSubmittedAt).toLowerCase()}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dash-hint">When a team uploads a payment, it shows up here and you get a notification.</p>
              )}
            </section>

            <section className="glass dash-panel">
              <div className="dash-panel-head">
                <div>
                  <p className="rk">Latest</p>
                  <h3>Activity</h3>
                </div>
                <button type="button" className="btn o" onClick={() => go('alerts')}>All notifications</button>
              </div>
              {notes.length ? (
                <ul className="dash-notes">
                  {notes.slice(0, 5).map((note) => (
                    <li key={note.id} className={note.readAt ? '' : 'is-new'}>
                      <div className="dash-note-head">
                        <strong>{note.title}</strong>
                        <time dateTime={note.createdAt}>{timeAgo(note.createdAt)}</time>
                      </div>
                      <p className="dash-note-body">{note.body}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dash-hint">New pairs and payments show up here.</p>
              )}
            </section>
          </div>
        ) : null}

        {summary && section === 'payments' ? (
          reviewQueue.length === 0 ? (
            <section className="glass dash-panel">
              <div className="dash-empty-box">
                <p>No payments waiting. You&apos;ll get a notification when a team uploads one.</p>
                {notifyState === 'idle' && pushSupported() ? (
                  <button type="button" className="btn on" onClick={enableAlerts}>Turn on alerts</button>
                ) : null}
              </div>
            </section>
          ) : (
            <div className="adm-list">
              {reviewQueue.map((team) => (
                <TeamCard key={team.id} team={team} busyId={busyId} onReview={review} />
              ))}
            </div>
          )
        ) : null}

        {summary && section === 'teams' ? (
          <section className="glass dash-panel">
            <div className="adm-filters">
              <div className="adm-pills" role="tablist" aria-label="Filter teams">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={filter === item.id}
                    className={`adm-pill ${filter === item.id ? 'is-on' : ''}`}
                    onClick={() => setFilter(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <label className="adm-search">
                <Icon name="search" />
                <span className="sr-only">Search by name or phone</span>
                <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or phone" />
              </label>
            </div>
            {teamsLoading ? <Loader label="Loading teams" size="md" /> : shown.length === 0 ? (
              <div className="dash-empty-box"><p>{q ? 'No team matches that search.' : 'No teams here yet.'}</p></div>
            ) : (
              <div className="adm-list">
                {shown.map((team) => (
                  <TeamCard key={team.id} team={team} busyId={busyId} onReview={review} />
                ))}
              </div>
            )}
          </section>
        ) : null}

        {summary && section === 'alerts' ? (
          <section className="glass dash-panel">
            <div className="dash-panel-head">
              <div>
                <p className="rk">Inbox</p>
                <h3>Pairs &amp; payments</h3>
              </div>
              <div className="dash-invite-actions">
                {pushSupported() && (notifyState === 'idle' || notifyState === 'busy') ? (
                  <button type="button" className="btn on" onClick={enableAlerts} disabled={notifyState === 'busy'}>
                    {notifyState === 'busy' ? <LoaderInline label="Waiting for your answer" /> : 'Turn on alerts'}
                  </button>
                ) : null}
                {unread > 0 ? <button type="button" className="btn o" onClick={markRead}>Mark all read</button> : null}
              </div>
            </div>
            {notifyState === 'on' ? (
              <p className="dash-hint">Alerts are on for this device. You get one when a payment comes in.</p>
            ) : null}
            {notifyState === 'blocked' ? (
              <p className="dash-hint">Alerts are blocked for this site. To get them, allow notifications in your browser settings.</p>
            ) : null}
            {notes.length === 0 ? (
              <div className="dash-empty-box"><p>No notifications yet.</p></div>
            ) : (
              <ul className="dash-notes">
                {notes.map((note) => (
                  <li key={note.id} className={note.readAt ? '' : 'is-new'}>
                    <div className="dash-note-head">
                      <strong>{note.title}</strong>
                      <time dateTime={note.createdAt}>{timeAgo(note.createdAt)}</time>
                    </div>
                    <p className="dash-note-body">{note.body}</p>
                    {note.type === 'payment_submitted' ? (
                      <button type="button" className="btn o" onClick={() => go('payments')}>Review payments</button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {summary && section === 'broadcast' ? (
          <form className="glass dash-panel adm-broadcast" onSubmit={sendBroadcast}>
            <div className="dash-panel-head">
              <div>
                <p className="rk">Every player</p>
                <h3>Send a message</h3>
              </div>
            </div>
            <p className="dash-hint">It goes to every player&apos;s notifications, and to their phone if they turned on alerts.</p>
            <label htmlFor="bc-title">Title</label>
            <input
              id="bc-title"
              maxLength={80}
              value={broadcast.title}
              onChange={(e) => setBroadcast((b) => ({ ...b, title: e.target.value }))}
              placeholder="PNC Padel"
            />
            <label htmlFor="bc-body">Message</label>
            <textarea
              id="bc-body"
              rows={4}
              maxLength={240}
              value={broadcast.body}
              onChange={(e) => setBroadcast((b) => ({ ...b, body: e.target.value }))}
              placeholder="e.g. Registration closes on Friday."
            />
            <div className="adm-broadcast-foot">
              <span className="dash-hint">{broadcast.body.length}/240</span>
              <button className="btn on" type="submit" disabled={sending}>
                {sending ? <LoaderInline label="Sending" /> : 'Send to all players'}
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  );
}

export default function AdminClient() {
  const [state, setState] = useState('checking'); // checking | out | in
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/me', { cache: 'no-store' })
      .then((response) => { if (!cancelled) setState(response.ok ? 'in' : 'out'); })
      .catch(() => { if (!cancelled) setState('out'); });
    return () => { cancelled = true; };
  }, []);

  const loggedOut = useCallback((message) => {
    setNotice(message || '');
    setState('out');
  }, []);

  if (state === 'checking') return <Loader label="Checking admin access" />;
  if (state === 'out') {
    return (
      <>
        {notice ? <p className="ok adm-notice" role="status">{notice}</p> : null}
        <LoginCard onDone={() => { setNotice(''); setState('in'); }} />
      </>
    );
  }
  return <Portal onLoggedOut={loggedOut} />;
}
