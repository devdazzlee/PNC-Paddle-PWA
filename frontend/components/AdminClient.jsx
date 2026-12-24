'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fmtTime, timeAgo } from '@/lib/format';
import { fmtDateTime, karachiToday, money } from '@/lib/eventInfo';
import { adminTarget, targetLabel } from '@/lib/noteTargets';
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
import {
  AdminContext, Badge, Chips, ExportButtons, FilterBar, MATCH_STATUS, PanelHead, RANGES, SearchBox, SelectFilter, UNREACHABLE,
  getJson, inRange, matches as search, rangeLabel,
} from './admin/AdminUi';
import TournamentsTab from './admin/TournamentsTab';
import ScheduleTab from './admin/ScheduleTab';
import LeaderboardTab from './admin/LeaderboardTab';
import TeamsTab, { PaymentsTab } from './admin/TeamsTab';
import PlayersTab from './admin/PlayersTab';
import EarningsTab from './admin/EarningsTab';
import { ShowMore, useShowMore } from './ShowMore';

const PUSH = { saveUrl: '/api/admin/push/subscribe', syncKey: 'pnc-admin-push-synced' };

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'events', label: 'Tournaments', icon: 'events' },
  { id: 'schedule', label: 'Schedule', icon: 'calendar' },
  { id: 'leaderboard', label: 'Leaderboard', icon: 'trophy' },
  { id: 'payments', label: 'Payments', icon: 'card' },
  { id: 'teams', label: 'Pairs', icon: 'users' },
  { id: 'players', label: 'Players', icon: 'user' },
  { id: 'earnings', label: 'Earnings', icon: 'wallet' },
  { id: 'alerts', label: 'Notifications', icon: 'bell' },
  { id: 'broadcast', label: 'Message players', icon: 'send' },
];

// Notification groups for the inbox filter.
const NOTE_GROUPS = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'payments', label: 'Payments', test: (t) => t === 'payment_submitted' || t === 'team_reviewed' },
  { value: 'pairs', label: 'Pairs & invites', test: (t) => t.startsWith('team_') || t.startsWith('invite_') },
  { value: 'players', label: 'New players', test: (t) => t === 'player_joined' },
  { value: 'events', label: 'Tournaments', test: (t) => t.startsWith('event_') },
  { value: 'matches', label: 'Matches', test: (t) => t.startsWith('match_') },
  { value: 'messages', label: 'Messages sent', test: (t) => t === 'broadcast_sent' },
];

const NOTE_COLUMNS = [
  { key: 'createdAt', label: 'When', type: 'datetime' },
  { key: 'title', label: 'Title' },
  { key: 'body', label: 'Details' },
  { key: 'type', label: 'Type', value: (n) => NOTE_GROUPS.find((g) => g.test?.(n.type || ''))?.label || 'Other' },
  { key: 'read', label: 'Read', value: (n) => (n.readAt ? 'Yes' : 'No') },
];

function adminUrl(note) {
  const target = adminTarget(note.type, note.data || {});
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(target)) if (value) params.set(key, value);
  return `/admin?${params}`;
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
      <AuthCard as="form" title="Admin" subtitle="Run tournaments, review payments and approve teams." onSubmit={submit} noValidate>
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

function NoteItem({ note, onOpen }) {
  const target = adminTarget(note.type, note.data || {});
  const cta = targetLabel(target.tab);
  return (
    <li className={`dash-note${note.readAt ? '' : ' is-new'}${cta ? ' is-link' : ''}`}>
      <button type="button" className="dash-note-open" onClick={() => onOpen(note)} aria-label={cta ? `${note.title}. ${cta}` : note.title}>
        <span className="dash-note-head">
          <strong>{note.title}</strong>
          <time dateTime={note.createdAt} title={fmtDateTime(note.createdAt)}>{timeAgo(note.createdAt)}</time>
        </span>
        <span className="dash-note-body">{note.body}</span>
        {cta ? <span className="dash-note-cta">{cta}<Icon name="arrow" /></span> : null}
      </button>
    </li>
  );
}

function Portal({ onLoggedOut }) {
  const [section, setSection] = useState('overview');
  const [params, setParams] = useState({}); // { filter, focus, event } handed to the open tab
  const [visit, setVisit] = useState(0); // remounts a tab when a notification opens it again
  const [menuOpen, setMenuOpen] = useState(false);
  const [summary, setSummary] = useState(null);
  const [notes, setNotes] = useState([]);
  const [unread, setUnread] = useState(0);
  const [reviewQueue, setReviewQueue] = useState([]);
  const [events, setEvents] = useState(null);
  const [today, setToday] = useState(null);
  const [flash, setFlash] = useState('');
  const [error, setError] = useState('');
  const [notifyState, setNotifyState] = useState('idle');
  const [loggingOut, setLoggingOut] = useState(false);
  const [broadcast, setBroadcast] = useState({ title: '', body: '' });
  const [sending, setSending] = useState(false);
  const [noteGroup, setNoteGroup] = useState('all');
  const [noteRange, setNoteRange] = useState('all');
  const [noteQuery, setNoteQuery] = useState('');
  const seen = useRef(null);

  // Every request from the tabs goes through here, so an ended session signs the admin out once.
  const api = useCallback(async (url, options) => {
    const result = await getJson(url, options);
    if (result.response.status === 401) {
      onLoggedOut('Your admin session ended. Log in again.');
      return { response: null, data: {} };
    }
    return result;
  }, [onLoggedOut]);

  const loadEvents = useCallback(async () => {
    const { response, data } = await api('/api/admin/events');
    if (response?.ok) setEvents(data.events || []);
    else if (response) setEvents((prev) => prev || []);
  }, [api]);

  // Counts, the inbox and the payments waiting for review, refreshed every 20 seconds.
  const refresh = useCallback(async () => {
    const [sum, inbox, queue] = await Promise.all([
      api('/api/admin/summary'),
      api('/api/admin/notifications'),
      api('/api/admin/teams?status=awaiting_approval'),
    ]);
    if (!sum.response || !inbox.response || !queue.response) return;
    if (!sum.response.ok) throw new Error(sum.data.error || UNREACHABLE);
    setSummary({ ...(sum.data.counts || {}), money: sum.data.money || {} });
    const list = inbox.data.notifications || [];
    if (seen.current) {
      const fresh = list.filter((note) => !seen.current.has(note.id) && !note.readAt);
      // On screen, the unread badge and the inbox carry it. In a background tab, also a system notification.
      if (fresh.length && document.visibilityState === 'hidden') {
        const note = fresh[0];
        showLocalNotification(note.title, note.body, `admin-${note.type}-${note.id}`, adminUrl(note)).catch(() => {});
      }
      if (fresh.some((note) => /^(event|match|team|payment)_/.test(note.type || ''))) loadEvents().catch(() => {});
    }
    seen.current = new Set(list.map((note) => note.id));
    setNotes(list);
    setUnread(inbox.data.unread || 0);
    setReviewQueue(queue.data.teams || []);
  }, [api, loadEvents]);

  const loadToday = useCallback(async () => {
    const { response, data } = await api('/api/admin/matches');
    if (!response?.ok) return;
    const day = karachiToday();
    setToday((data.matches || []).filter((m) => m.startsAt && m.startsAt.slice(0, 10) === day && m.status !== 'cancelled'));
  }, [api]);

  useEffect(() => {
    refresh().catch((e) => setError(e.message || UNREACHABLE));
    loadEvents().catch(() => {});
    const timer = setInterval(() => { refresh().catch(() => {}); }, 20000);
    return () => clearInterval(timer);
  }, [refresh, loadEvents]);

  useEffect(() => {
    if (section === 'overview') loadToday().catch(() => {});
  }, [section, loadToday]);

  useEffect(() => {
    if (!pushSupported()) return;
    if (Notification.permission === 'granted') {
      setNotifyState('on');
      // Keeps this browser on the admin alert list (saved once per browser session).
      ensurePushSubscription(PUSH).catch(() => {});
    } else if (Notification.permission === 'denied') setNotifyState('blocked');
  }, []);

  // A phone notification opens /admin?tab=…&filter=…&focus=…: start there, then tidy the address.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const tab = query.get('tab');
    if (!tab || !NAV.some((item) => item.id === tab)) return;
    const next = {};
    for (const key of ['filter', 'focus', 'event']) {
      const value = query.get(key);
      if (value && /^[\w-]+$/.test(value)) next[key] = value;
    }
    setSection(tab);
    setParams(next);
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);

  function go(id, next = {}) {
    setSection(id);
    setParams(next);
    setVisit((n) => n + 1);
    setMenuOpen(false);
    setError('');
    setFlash('');
    window.scrollTo({ top: 0 });
  }

  function openNote(note) {
    if (!note.readAt) {
      setNotes((rows) => rows.map((n) => (n.id === note.id ? { ...n, readAt: new Date().toISOString() } : n)));
      setUnread((n) => Math.max(0, n - 1));
      api(`/api/admin/notifications/${note.id}/read`, { method: 'POST' })
        .then(({ response, data }) => { if (response?.ok && typeof data.unread === 'number') setUnread(data.unread); })
        .catch(() => {});
    }
    const target = adminTarget(note.type, note.data || {});
    if (target.tab === 'alerts') return;
    const next = {};
    if (target.filter) next.filter = target.filter;
    if (target.focus) next.focus = target.focus;
    if (note.data?.eventSlug && (target.tab === 'schedule' || target.tab === 'events')) next.event = target.tab === 'schedule' ? note.data.eventSlug : undefined;
    go(target.tab, next);
  }

  async function markRead() {
    const { response } = await api('/api/admin/notifications/read', { method: 'POST' });
    if (!response) return;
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
      setFlash("Alerts are on. You'll get a notification on this device for every new payment, pair and player.");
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
      const { response, data } = await api('/api/admin/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: broadcast.title.trim(), body: broadcast.body.trim() }),
      });
      if (!response) return;
      if (!response.ok) {
        setError(data.error || 'Could not send the message.');
        return;
      }
      setBroadcast({ title: '', body: '' });
      setFlash(`Sent to ${data.players} ${data.players === 1 ? 'player' : 'players'}${data.pushSent ? `, ${data.pushSent} on their phones` : ''}.`);
      refresh().catch(() => {});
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

  const context = useMemo(() => ({ api, events, loadEvents, setFlash, setError }), [api, events, loadEvents]);

  const counts = summary || {};
  const cash = counts.money || {};
  const toReview = counts.toReview ?? reviewQueue.length;
  const current = NAV.find((item) => item.id === section) || NAV[0];
  const notesShown = notes.filter((note) => {
    if (noteGroup === 'unread' && note.readAt) return false;
    const group = NOTE_GROUPS.find((g) => g.value === noteGroup);
    if (group?.test && !group.test(note.type || '')) return false;
    return inRange(note.createdAt, noteRange) && search(noteQuery, [note.title, note.body]);
  });
  // New notifications arrive every 20 seconds: only a filter change folds the list back to the first page.
  const notePager = useShowMore(notesShown, { pageSize: 30, resetKey: `${noteGroup}|${noteRange}|${noteQuery}` });

  return (
    <AdminContext.Provider value={context}>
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
                aria-current={section === item.id ? 'page' : undefined}
              >
                <span className="dsh-nav-label">
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                </span>
                {item.id === 'payments' && toReview > 0 ? <em>{toReview}</em> : null}
                {item.id === 'alerts' && unread > 0 ? <em>{unread}</em> : null}
                {item.id === 'schedule' && counts.matchesToday > 0 ? <small>{counts.matchesToday} today</small> : null}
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

          {!summary && !error ? <Loader label="Loading the admin portal" size="md" /> : null}

          {summary && section === 'overview' ? (
            <div className="dsh-grid">
              <div className="adm-kpis">
                {[
                  { label: 'Payments to review', value: toReview, tab: 'payments', hot: toReview > 0 },
                  { label: 'Money received', value: money(cash.received), tab: 'earnings' },
                  { label: 'In review', value: money(cash.inReview), tab: 'payments' },
                  { label: 'Still to collect', value: money(cash.expected), tab: 'earnings' },
                  { label: 'Approved pairs', value: counts.approved ?? 0, tab: 'teams', filter: 'approved' },
                  { label: 'Waiting for payment', value: counts.awaitingPayment ?? 0, tab: 'teams', filter: 'awaiting_payment' },
                  { label: 'Open invites', value: counts.invites ?? 0, tab: 'teams', filter: 'invites' },
                  { label: 'Players', value: counts.players ?? 0, note: counts.newPlayers ? `${counts.newPlayers} new this week` : '', tab: 'players' },
                  { label: 'Matches today', value: counts.matchesToday ?? 0, note: `${counts.matchesUpcoming ?? 0} coming up`, tab: 'schedule' },
                  { label: 'Tournaments live', value: counts.published ?? 0, note: counts.drafts ? `${counts.drafts} draft${counts.drafts === 1 ? '' : 's'}` : '', tab: 'events' },
                ].map((tile) => (
                  <button
                    key={tile.label}
                    type="button"
                    className={`adm-kpi${tile.hot ? ' is-hot' : ''}`}
                    onClick={() => go(tile.tab, tile.filter ? { filter: tile.filter } : {})}
                  >
                    <span>{tile.label}</span>
                    <b>{tile.value}</b>
                    {tile.note ? <small>{tile.note}</small> : null}
                  </button>
                ))}
              </div>

              <section className="glass dash-panel">
                <PanelHead kicker="Payments" title={toReview ? `${toReview} waiting for review` : 'Nothing to review'}>
                  {toReview ? <button type="button" className="btn on" onClick={() => go('payments')}>Review now</button> : null}
                </PanelHead>
                {reviewQueue.length ? (
                  <ul className="dash-regs">
                    {reviewQueue.slice(0, 5).map((team) => (
                      <li key={team.id}>
                        <div className="dash-reg-main">
                          <strong>{team.captain?.name} &amp; {team.partner?.name}</strong>
                          <span>{team.eventName} · {team.categoryLabel} · {money(team.amountDue)} · sent {timeAgo(team.paymentSubmittedAt).toLowerCase()}</span>
                        </div>
                        <button type="button" className="btn o" onClick={() => go('payments', { focus: `team-${team.id}` })}>Review</button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="dash-hint">When a team uploads a payment, it shows up here and you get a notification.</p>
                )}
              </section>

              <section className="glass dash-panel">
                <PanelHead kicker="Schedule" title={today && today.length ? `${today.length} ${today.length === 1 ? 'match' : 'matches'} today` : 'No matches today'}>
                  <button type="button" className="btn o" onClick={() => go('schedule')}>Full schedule</button>
                </PanelHead>
                {today && today.length ? (
                  <ul className="dash-regs">
                    {today.map((m) => (
                      <li key={m.id}>
                        <div className="dash-reg-main">
                          <strong>{fmtTime(m.startsAt)}{m.court ? ` · Court ${m.court}` : ''} · {m.teamA.name} vs {m.teamB.name}</strong>
                          <span>{m.eventName} · {m.categoryLabel}{m.round ? ` · ${m.round}` : ''}{m.score ? ` · ${m.score}` : ''}</span>
                        </div>
                        <Badge status={m.status} map={MATCH_STATUS} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="dash-hint">{today === null ? 'Loading today’s matches…' : 'Add matches in Schedule. Each player gets the day, time and court.'}</p>
                )}
              </section>

              <section className="glass dash-panel">
                <PanelHead kicker="Latest" title="Activity">
                  <button type="button" className="btn o" onClick={() => go('alerts')}>All notifications</button>
                </PanelHead>
                {notes.length ? (
                  <ul className="dash-notes">
                    {notes.slice(0, 6).map((note) => <NoteItem key={note.id} note={note} onOpen={openNote} />)}
                  </ul>
                ) : (
                  <p className="dash-hint">New players, pairs, payments and results show up here.</p>
                )}
              </section>
            </div>
          ) : null}

          {summary && section === 'events' ? (
            <TournamentsTab key={`events-${visit}`} focusSlug={params.focus?.startsWith('event-') ? params.focus.slice(6) : ''} onOpen={go} />
          ) : null}
          {summary && section === 'schedule' ? <ScheduleTab key={`schedule-${visit}`} initial={params} /> : null}
          {summary && section === 'leaderboard' ? <LeaderboardTab key={`board-${visit}`} initial={params} /> : null}
          {summary && section === 'payments' ? (
            <PaymentsTab key={`payments-${visit}`} initial={params} onReviewed={() => refresh().catch(() => {})} />
          ) : null}
          {summary && section === 'teams' ? <TeamsTab key={`teams-${visit}`} initial={params} /> : null}
          {summary && section === 'players' ? <PlayersTab key={`players-${visit}`} initial={params} /> : null}
          {summary && section === 'earnings' ? <EarningsTab key={`earnings-${visit}`} /> : null}

          {summary && section === 'alerts' ? (
            <section className="glass dash-panel">
              <PanelHead kicker="Inbox" title="Notifications">
                <ExportButtons
                  name="notifications"
                  title="Admin notifications"
                  filters={[
                    { label: 'Type', value: noteGroup !== 'all' ? NOTE_GROUPS.find((g) => g.value === noteGroup)?.label : '' },
                    { label: 'Date', value: noteRange !== 'all' ? rangeLabel(noteRange) : '' },
                    { label: 'Search', value: noteQuery.trim() },
                  ]}
                  columns={NOTE_COLUMNS}
                  rows={notesShown}
                />
                {pushSupported() && (notifyState === 'idle' || notifyState === 'busy') ? (
                  <button type="button" className="btn on" onClick={enableAlerts} disabled={notifyState === 'busy'}>
                    {notifyState === 'busy' ? <LoaderInline label="Waiting for your answer" /> : 'Turn on alerts'}
                  </button>
                ) : null}
                {unread > 0 ? <button type="button" className="btn o" onClick={markRead}>Mark all read</button> : null}
              </PanelHead>
              {notifyState === 'on' ? (
                <p className="dash-hint">Alerts are on for this device: new payments, pairs, invites and players.</p>
              ) : null}
              {notifyState === 'blocked' ? (
                <p className="dash-hint">Alerts are blocked for this site. To get them, allow notifications in your browser settings.</p>
              ) : null}
              <Chips
                label="Filter notifications"
                value={noteGroup}
                onChange={setNoteGroup}
                options={NOTE_GROUPS.map((g) => ({
                  value: g.value,
                  label: g.label,
                  count: g.value === 'all' ? notes.length : g.value === 'unread' ? unread : notes.filter((n) => g.test(n.type || '')).length,
                }))}
              />
              <FilterBar>
                <SearchBox value={noteQuery} onChange={setNoteQuery} placeholder="Search notifications" />
                <SelectFilter label="Date" value={noteRange} onChange={setNoteRange} options={RANGES.map((r) => ({ value: r.id, label: r.label }))} />
              </FilterBar>
              {notesShown.length === 0 ? (
                <div className="dash-empty-box adm-empty"><p>{notes.length ? 'Nothing fits these filters.' : 'No notifications yet.'}</p></div>
              ) : (
                <>
                  <ul className="dash-notes">
                    {notePager.shown.map((note) => <NoteItem key={note.id} note={note} onOpen={openNote} />)}
                  </ul>
                  <ShowMore pager={notePager} noun="notifications" />
                </>
              )}
            </section>
          ) : null}

          {summary && section === 'broadcast' ? (
            <form className="glass dash-panel adm-broadcast" onSubmit={sendBroadcast}>
              <PanelHead kicker="Every player" title="Send a message" />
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
    </AdminContext.Provider>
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
