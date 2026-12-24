'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fmtDay, timeAgo } from '@/lib/format';
import { PHASE_LABEL, eventPhase, fmtRange, money } from '@/lib/eventInfo';
import { playerTarget, targetLabel } from '@/lib/noteTargets';
import { useAuth } from './AuthProvider';
import RequireAuth from './RequireAuth';
import { LoaderInline, Spinner } from './Loader';
import Icon from './DashIcon';
import DashboardSkeleton from './DashboardSkeleton';
import ProfilePanel from './ProfilePanel';
import SecurityPanel from './SecurityPanel';
import { MatchesPanel, PaymentsPanel, NextMatchCard } from './DashboardPanels';
import { avatarUrl } from './PhotoField';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { SITE } from '@/lib/site';
import { ShowMore, useShowMore } from './ShowMore';
import {
  ensurePushSubscription,
  friendlyPushError,
  pushSupported,
  requestNotificationPermission,
  showLocalNotification,
} from '@/lib/pwa';

function PlayerAvatar({ player, name, className = 'dash-avatar' }) {
  const src = avatarUrl(player?.avatar);
  const label = name || player?.name || 'P';
  return (
    <div className={className} aria-hidden="true">
      {src ? <img src={src} alt="" /> : getInitials(label)}
    </div>
  );
}

const STATUS_LABEL = {
  awaiting_partner: 'Waiting for pair',
  awaiting_payment: 'Payment due',
  awaiting_approval: 'Club checking',
  approved: 'Approved',
  rejected: 'Payment rejected',
  cancelled: 'Cancelled',
};

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'alerts', label: 'Notifications', icon: 'bell' },
  { id: 'events', label: 'All events', icon: 'events' },
  { id: 'register', label: 'Register', icon: 'plus' },
  { id: 'invites', label: 'Pair invites', icon: 'invite' },
  { id: 'teams', label: 'My teams', icon: 'users' },
  { id: 'matches', label: 'Matches', icon: 'calendar' },
  { id: 'payments', label: 'Payments', icon: 'card' },
  { id: 'profile', label: 'Profile', icon: 'user' },
];

function getInitials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  return (parts[0] || 'P').slice(0, 2).toUpperCase();
}

const CONFIRMED = ['awaiting_payment', 'awaiting_approval', 'approved'];
// A pair whose payment the club rejected is still a pair (they upload again). Same as the server's TAKEN_STATUSES.
const TAKEN = [...CONFIRMED, 'rejected'];
// Open invites one player may have out for one event (the server checks the same limit).
const MAX_OPEN_INVITES = 5;

// "PKR 2,500 / player", or "PKR 2,000–3,000 / player" when the categories differ.
function feeLine(event) {
  const fees = [...new Set((event.categories || []).map((c) => c.fee))].filter(Number.isFinite).sort((a, b) => a - b);
  if (fees.length > 1) return `${money(fees[0])}–${fees[fees.length - 1].toLocaleString('en-US')} / player`;
  return `${money(fees[0] ?? event.fee)} / player`;
}

// "Just now" → "just now" mid-sentence ("Sent just now"); dates like "20 Dec" stay as they are.
const inSentence = (text) => (/^[A-Z][a-z]/.test(text) ? text[0].toLowerCase() + text.slice(1) : text);

// Where a notification leads (lib/noteTargets.js, the same table the phone push uses).
function noteUrl(note) {
  const target = playerTarget(note.type, note.data || {});
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(target)) if (value) params.set(key, value);
  return `/dashboard?${params}`;
}

// Notification filters in the inbox.
const NOTE_GROUPS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'pairing', label: 'Pairing', test: (type) => type.startsWith('pair_') },
  { id: 'payments', label: 'Payments', test: (type) => type.startsWith('payment_') || type.startsWith('team_') },
  { id: 'matches', label: 'Matches', test: (type) => type.startsWith('match_') },
  { id: 'events', label: 'Tournaments', test: (type) => type.startsWith('event_') || type === 'broadcast' },
];

const PICK_MODES = [
  { value: 'first', label: 'First to accept', hint: 'The first player to accept becomes your pair.' },
  { value: 'choose', label: "I'll choose", hint: 'Players say yes, then you pick one of them.' },
];

const isOpenInvite = (team) => team.status === 'awaiting_partner';
// In "I'll choose" mode an invited player who accepts says yes; the sender then picks one of them.
const saidYes = (team) => isOpenInvite(team) && team.pickMode === 'choose' && Boolean(team.respondedAt);
const firstNameOf = (name) => String(name || '').trim().split(/\s+/)[0] || 'Your pair';

// What happened to a pair invite, worded for whoever is looking: the player who sent it or the one invited.
// Every team starts as an invite from its captain, so this works on any team row.
function inviteOutcome(team, meId) {
  const sent = team.captainId === meId;
  const them = (sent ? team.partner?.name : team.captain?.name) || 'Your pair';
  if (saidYes(team)) {
    return sent
      ? { key: 'said_yes', label: 'Said yes', tone: 'on', note: `${them} said yes. Pick them as your pair, or wait for the others.` }
      : { key: 'said_yes', label: 'You said yes', tone: 'on', note: `Waiting for ${them} to pick their pair.` };
  }
  if (isOpenInvite(team)) {
    if (sent) return { key: 'waiting', label: 'Waiting', tone: 'open', note: `Waiting for ${them} to answer.` };
    return {
      key: 'waiting',
      label: 'Needs answer',
      tone: 'open',
      note: team.pickMode === 'choose' ? `${them} will pick their pair from the players who accept.` : '',
    };
  }
  if (TAKEN.includes(team.status)) {
    const picked = team.pickMode === 'choose';
    let note = `You accepted. You're paired with ${them}.`;
    if (sent) note = picked ? `You picked ${them}. You're a pair.` : `${them} accepted. You're a pair.`;
    else if (picked) note = `${them} picked you. You're a pair.`;
    return { key: 'accepted', label: sent && picked ? 'Picked' : 'Accepted', tone: 'on', note };
  }
  switch (team.closedReason) {
    case 'declined':
      return { key: 'declined', label: 'Declined', tone: 'no', note: sent ? `${them} declined your invite.` : 'You declined this invite.' };
    case 'withdrawn':
      return { key: 'cancelled', label: 'Cancelled', tone: '', note: sent ? 'You cancelled this invite.' : `${them} cancelled this invite.` };
    case 'partner_paired':
      return {
        key: 'closed',
        label: 'Closed',
        tone: '',
        note: sent ? `${them} paired with someone else.` : 'Closed when you paired up with someone else.',
      };
    case 'captain_paired':
      return {
        key: 'closed',
        label: 'Closed',
        tone: '',
        note: sent ? 'Closed when you paired up with someone else.' : `${them} paired with someone else.`,
      };
    case 'not_picked':
      return {
        key: 'not_picked',
        label: 'Not picked',
        tone: '',
        note: sent ? 'Closed when you picked another player.' : `${them} picked another player.`,
      };
    case 'unpaired':
      return { key: 'unpaired', label: 'Unpaired', tone: '', note: 'Accepted, then unpaired.' };
    default:
      return { key: 'closed', label: 'Closed', tone: '', note: '' };
  }
}

function InviteAnswer({ team, busyId, onRespond }) {
  return (
    <div className="dash-invite-actions">
      <button className="btn on" type="button" disabled={!!busyId} onClick={() => onRespond(team.id, 'accept')}>
        {busyId === `accept-${team.id}` ? <LoaderInline label="Accepting" /> : 'Accept'}
      </button>
      <button className="btn o" type="button" disabled={!!busyId} onClick={() => onRespond(team.id, 'decline')}>
        {busyId === `decline-${team.id}` ? <LoaderInline label="Declining" /> : 'Decline'}
      </button>
    </div>
  );
}

function PickButton({ team, busyId, onPick }) {
  return (
    <button className="btn on" type="button" disabled={!!busyId} onClick={() => onPick(team)}>
      {busyId === `pick-${team.id}` ? <LoaderInline label="Pairing" /> : `Pick ${firstNameOf(team.partner?.name)} as my pair`}
    </button>
  );
}

function UnpairConfirm({ team, mateName, busyId, onYes, onNo }) {
  const isInvite = team.status === 'awaiting_partner';
  const busy = busyId === `cancel-${team.id}`;
  return (
    <div className="dash-confirm" role="group" aria-labelledby={`unpair-q-${team.id}`}>
      <p id={`unpair-q-${team.id}`}>
        {isInvite
          ? `Cancel your invite to ${mateName || 'your pair'}? They'll be told.`
          : `Unpair from ${mateName || 'your pair'}? You'll both be free to register for this event with someone else, and they'll be told.`}
      </p>
      <div className="dash-invite-actions">
        <button className="btn warn" type="button" disabled={!!busyId} onClick={onYes}>
          {busy ? <LoaderInline label={isInvite ? 'Cancelling' : 'Unpairing'} /> : (isInvite ? 'Yes, cancel invite' : 'Yes, unpair')}
        </button>
        <button className="btn o" type="button" disabled={busy} onClick={onNo}>
          {isInvite ? 'Keep invite' : 'Keep pair'}
        </button>
      </div>
    </div>
  );
}

// "Who becomes your pair?" for one event's open invites, with room to invite more players.
function InviteGroup({ slug, event, rows, busyId, onMode, onInviteMore }) {
  const mode = rows[0]?.pickMode === 'choose' ? 'choose' : 'first';
  const yes = rows.filter(saidYes).length;
  const canAdd = rows.length < MAX_OPEN_INVITES && (!event || eventPhase(event) === 'open');
  const busy = busyId === `mode-${slug}`;
  return (
    <div className="dash-inv-group">
      <div className="dash-inv-group-head">
        <div>
          <strong>{event?.name || rows[0]?.eventName || slug}</strong>
          <span>
            {rows.length} open {rows.length === 1 ? 'invite' : 'invites'}
            {yes ? ` · ${yes} said yes` : ''}
          </span>
        </div>
        {canAdd ? (
          <button type="button" className="btn o" onClick={() => onInviteMore(slug)}>Invite another player</button>
        ) : null}
      </div>
      <p className="dash-mode-q" id={`mode-q-${slug}`}>
        Who becomes your pair? {busy ? <Spinner size="xs" /> : null}
      </p>
      <div className="dash-mode" role="radiogroup" aria-labelledby={`mode-q-${slug}`}>
        {PICK_MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={mode === item.value}
            className={`dash-mode-opt${mode === item.value ? ' is-on' : ''}`}
            disabled={!!busyId}
            onClick={() => { if (mode !== item.value) onMode(slug, item.value); }}
          >
            <b>{item.label}</b>
            <small>{item.hint}</small>
          </button>
        ))}
      </div>
    </div>
  );
}

// Invites the player received and sent, with what happened to each one.
function InvitesPanel({
  teams, player, view, onView, busyId, onRespond, onPick, onTakeBack, confirmId, onConfirm, onCancelInvite,
  onOpenTeams, onRegister, onInviteMore, onMode, eventsBySlug,
}) {
  const rank = (team) => (saidYes(team) ? 0 : isOpenInvite(team) ? 1 : 2);
  const ordered = (rows) => [...rows].sort((a, b) => rank(a) - rank(b));
  const received = teams.filter((t) => t.partnerId === player.id);
  const sent = teams.filter((t) => t.captainId === player.id);
  const needAnswer = received.filter((t) => isOpenInvite(t) && !t.respondedAt).length;
  const toPick = sent.filter(saidYes).length;
  const sentKeys = sent.map((t) => inviteOutcome(t, player.id).key);
  const tally = (...keys) => sentKeys.filter((key) => keys.includes(key)).length;
  const stats = [
    { label: 'Sent', value: sent.length },
    { label: 'Accepted', value: tally('accepted', 'unpaired', 'said_yes', 'not_picked') },
    { label: 'Declined', value: tally('declined') },
    { label: 'Waiting', value: tally('waiting') },
  ];
  const groups = [...new Set(sent.filter(isOpenInvite).map((t) => t.eventSlug))]
    .map((slug) => ({ slug, rows: sent.filter((t) => isOpenInvite(t) && t.eventSlug === slug) }));
  const rows = ordered(view === 'sent' ? sent : received);

  return (
    <section className="glass dash-panel">
      <div className="dash-panel-head">
        <div>
          <p className="rk">Pairing</p>
          <h3>Invites & replies</h3>
        </div>
      </div>

      <div className="dash-tabs" role="tablist" aria-label="Pair invites">
        <button
          type="button"
          role="tab"
          id="inv-tab-received"
          aria-selected={view === 'received'}
          aria-controls="inv-panel"
          className={`dash-tab ${view === 'received' ? 'is-on' : ''}`}
          onClick={() => onView('received')}
        >
          Received
          {needAnswer ? <em aria-label={`${needAnswer} need an answer`}>{needAnswer}</em> : <small>{received.length}</small>}
        </button>
        <button
          type="button"
          role="tab"
          id="inv-tab-sent"
          aria-selected={view === 'sent'}
          aria-controls="inv-panel"
          className={`dash-tab ${view === 'sent' ? 'is-on' : ''}`}
          onClick={() => onView('sent')}
        >
          Sent
          {toPick ? <em aria-label={`${toPick} said yes`}>{toPick}</em> : <small>{sent.length}</small>}
        </button>
      </div>

      <div id="inv-panel" role="tabpanel" aria-labelledby={view === 'sent' ? 'inv-tab-sent' : 'inv-tab-received'}>
        {view === 'sent' && sent.length > 0 ? (
          <dl className="dash-inv-stats">
            {stats.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {view === 'sent' ? groups.map((group) => (
          <InviteGroup key={group.slug} {...group} event={eventsBySlug.get(group.slug)} busyId={busyId} onMode={onMode} onInviteMore={onInviteMore} />
        )) : null}

        {rows.length === 0 ? (
          <div className="dash-empty-box">
            <p>
              {view === 'sent'
                ? "You haven't sent any pair invites yet. You can invite several players and pair with the first to accept, or pick one yourself."
                : 'No invites yet. When a player adds you as their pair, it shows up here.'}
            </p>
            {view === 'sent' ? (
              <button type="button" className="btn on" onClick={onRegister}>Register with a pair</button>
            ) : null}
          </div>
        ) : (
          <ul className="dash-inv-list">
            {rows.map((team) => {
              const isSent = team.captainId === player.id;
              const them = isSent ? team.partner : team.captain;
              const outcome = inviteOutcome(team, player.id);
              const open = isOpenInvite(team);
              const yes = saidYes(team);
              const paired = outcome.key === 'accepted';
              return (
                <li key={team.id} id={`inv-${team.id}`} className={`dash-inv${yes ? ' is-yes' : open ? ' is-live' : ''}`}>
                  <PlayerAvatar player={them} name={them?.name} className="dash-avatar dash-avatar-xs" />
                  <div className="dash-inv-main">
                    <div className="dash-inv-top">
                      <strong>{them?.name || 'Player'}</strong>
                      <span className={`dash-badge ${outcome.tone}`}>{outcome.label}</span>
                    </div>
                    <p className="dash-inv-meta">
                      {team.eventName} · {team.categoryLabel} · {isSent ? 'Sent' : 'Received'} {inSentence(timeAgo(team.createdAt))}
                    </p>
                    {outcome.note ? <p className="dash-inv-note">{outcome.note}</p> : null}

                    {open && !isSent && !yes ? (
                      <div className="dash-inv-actions">
                        <InviteAnswer team={team} busyId={busyId} onRespond={onRespond} />
                      </div>
                    ) : null}
                    {open && !isSent && yes ? (
                      <div className="dash-inv-actions">
                        <button type="button" className="dash-unpair" disabled={!!busyId} onClick={() => onTakeBack(team.id)}>
                          {busyId === `decline-${team.id}` ? <LoaderInline label="Taking back" size="xs" /> : 'Take back my yes'}
                        </button>
                      </div>
                    ) : null}
                    {open && isSent ? (
                      confirmId === team.id ? (
                        <UnpairConfirm
                          team={team}
                          mateName={them?.name}
                          busyId={busyId}
                          onYes={() => onCancelInvite(team)}
                          onNo={() => onConfirm(null)}
                        />
                      ) : (
                        <div className="dash-inv-actions">
                          {yes ? <PickButton team={team} busyId={busyId} onPick={onPick} /> : null}
                          <button type="button" className="dash-unpair" disabled={!!busyId} onClick={() => onConfirm(team.id)}>
                            Cancel invite
                          </button>
                        </div>
                      )
                    ) : null}
                    {paired ? (
                      <div className="dash-inv-actions">
                        <button type="button" className="dash-link-btn" onClick={onOpenTeams}>
                          {team.status === 'awaiting_payment' && isSent ? 'Upload payment in My teams' : 'See team in My teams'}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

// `invited`: this player's open invites for the event. The form stays open after each invite, so they can
// invite several players; `mode` decides who becomes the pair.
function JoinForm({ event, invited = [], onCreated, onCancel, onDone }) {
  const categories = event.categories || [];
  const isFull = (item) => item.spotsLeft === 0;
  const [category, setCategory] = useState(
    invited[0]?.category || (categories.find((item) => !isFull(item)) || categories[0])?.key || '',
  );
  const chosen = categories.find((item) => item.key === category) || null;
  const [mode, setMode] = useState(invited[0]?.pickMode === 'choose' ? 'choose' : 'first');
  const [sentTo, setSentTo] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState(null); // { player, availability } or { error, code }
  const [looking, setLooking] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [shared, setShared] = useState(false);
  const cache = useRef(new Map());

  const digits = phone.replace(/\D/g, '');
  const partner = result?.player || null;
  const available = Boolean(partner && result.availability?.ok !== false);
  const firstName = partner?.name?.trim().split(/\s+/)[0] || '';
  const full = invited.length >= MAX_OPEN_INVITES;

  // Searches as soon as the number is complete. One request returns the player and whether they are free.
  useEffect(() => {
    setError('');
    if (digits.length < 10) {
      setResult(null);
      setLooking(false);
      return undefined;
    }
    const hit = cache.current.get(digits);
    if (hit) {
      setResult(hit);
      setLooking(false);
      return undefined;
    }
    const controller = new AbortController();
    setResult(null);
    setLooking(true);
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/players/lookup?phone=${digits}&event=${encodeURIComponent(event.slug)}`,
          { cache: 'no-store', signal: controller.signal },
        );
        const data = await response.json().catch(() => ({}));
        const next = response.ok
          ? { player: data.player, availability: data.availability }
          : { error: data.error || 'Could not look up that number.', code: data.code || 'error' };
        if (response.ok || response.status === 404 || response.status === 400) cache.current.set(digits, next);
        if (!controller.signal.aborted) setResult(next);
      } catch (err) {
        if (err?.name !== 'AbortError') {
          setResult({ error: "We can't reach the server right now. Please try again.", code: 'error' });
        }
      } finally {
        if (!controller.signal.aborted) setLooking(false);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [digits, event.slug]);

  async function sendInvite(e) {
    e.preventDefault();
    if (!available || sending || full) return;
    if (!chosen) {
      setError('Choose a category first.');
      return;
    }
    setSending(true);
    setError('');
    setSentTo('');
    try {
      const response = await fetch('/api/me/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: event.slug, category, partnerPhone: partner.phone, mode }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        cache.current.delete(digits);
        setError(data.error || 'Could not send the invite. Please try again.');
        return;
      }
      // Ready for the next player: clear the number and say who was just invited.
      cache.current.clear();
      setPhone('');
      setResult(null);
      setSentTo(data.team?.partner?.name || partner.name);
      onCreated(data.team);
    } catch {
      setError("We can't reach the server right now. Please try again in a minute.");
    } finally {
      setSending(false);
    }
  }

  async function shareSignup() {
    const url = `${window.location.origin}/signup`;
    const text = 'Create your PNC Padel account so we can register as a pair:';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'PNC Padel', text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShared(true);
      setTimeout(() => setShared(false), 2500);
    } catch {
      // Share sheet closed, or clipboard blocked.
    }
  }

  let help = invited.length
    ? 'Add another player. They need a PNC Padel account. We search as you type.'
    : 'Your pair needs a PNC Padel account. We search as you type.';
  let helpTone = '';
  if (looking) help = 'Searching…';
  else if (partner && !available) {
    help = result.availability.message;
    helpTone = ' is-warn';
  } else if (partner) help = `${firstName} can be invited for this event.`;
  else if (result?.error) {
    help = result.error;
    helpTone = ' is-err';
  }

  return (
    <form className="glass dash-join" onSubmit={sendInvite} noValidate>
      <div className="dash-join-head">
        <div className="dash-join-title">
          <p className="rk">Register with pair</p>
          <h3>{event.name}</h3>
          <ul className="dash-join-meta">
            <li>{fmtRange(event)}</li>
            {event.venue ? <li>{event.venue}</li> : null}
            {chosen ? <li>{money(chosen.fee)} / player · {money(chosen.fee * 2)} / pair</li> : null}
          </ul>
        </div>
        <button type="button" className="dash-icon-btn" onClick={onCancel} aria-label="Close">
          <Icon name="close" />
        </button>
      </div>

      {invited.length ? (
        <div className="dash-invited">
          <span>Invited for this event</span>
          <ul>
            {invited.map((team) => (
              <li key={team.id} className={saidYes(team) ? 'is-yes' : ''}>
                {team.partner?.name}
                <em>{saidYes(team) ? 'said yes' : 'waiting'}</em>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <fieldset className="dash-step">
        <legend className="dash-step-label"><span className="dash-step-n">1</span>Category</legend>
        {categories.length === 0 ? (
          <p className="dash-help is-warn">This tournament has no categories yet. Please check back soon.</p>
        ) : (
          <div className="dash-seg dash-seg-cats" style={{ '--cols': Math.min(categories.length, 3) }}>
            {categories.map((item) => {
              const off = isFull(item) && category !== item.key;
              return (
                <label key={item.key} className={`dash-seg-opt${category === item.key ? ' is-on' : ''}${off ? ' is-off' : ''}`}>
                  <input
                    type="radio"
                    name="category"
                    value={item.key}
                    checked={category === item.key}
                    disabled={off}
                    onChange={() => setCategory(item.key)}
                  />
                  <span>{item.label}</span>
                  <small>
                    {money(item.fee)} / player
                    {item.spotsLeft === 0 ? ' · Full' : item.spotsLeft !== null && item.spotsLeft !== undefined ? ` · ${item.spotsLeft} left` : ''}
                  </small>
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      <div className="dash-step">
        <label className="dash-step-label" htmlFor="pair-phone">
          <span className="dash-step-n">2</span>Your pair&apos;s phone number
        </label>
        <div className={`dash-phone${partner ? (available ? ' is-ok' : ' is-warn') : result?.error ? ' is-err' : ''}`}>
          <Icon name="phone" />
          <input
            id="pair-phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={phone}
            onChange={(e) => { setPhone(e.target.value); setSentTo(''); }}
            placeholder="03xx xxxxxxx"
            aria-describedby="pair-phone-help"
            aria-invalid={result?.error || (partner && !available) ? 'true' : 'false'}
          />
          <span className="dash-phone-state" aria-hidden="true">
            {looking ? <Spinner size="sm" /> : partner && available ? <Icon name="check" /> : null}
          </span>
        </div>

        {partner ? (
          <div className={`dash-partner-card${available ? '' : ' is-busy'}`}>
            <PlayerAvatar player={partner} name={partner.name} className="dash-avatar dash-avatar-sm" />
            <div className="dash-partner-copy">
              <strong>{partner.name}</strong>
              <span>{partner.phone}</span>
            </div>
            <span className={`dash-avail ${available ? 'is-ok' : 'is-no'}`}>{available ? 'Available' : 'Not available'}</span>
          </div>
        ) : null}

        <p id="pair-phone-help" className={`dash-help${helpTone}`} aria-live="polite">{help}</p>
        {result?.code === 'not_found' ? (
          <button type="button" className="dash-link-btn" onClick={shareSignup}>
            {shared ? 'Link copied' : 'Send them the signup link'}
          </button>
        ) : null}
      </div>

      <fieldset className="dash-step">
        <legend className="dash-step-label"><span className="dash-step-n">3</span>Who becomes your pair?</legend>
        <div className="dash-mode">
          {PICK_MODES.map((item) => (
            <label key={item.value} className={`dash-mode-opt${mode === item.value ? ' is-on' : ''}`}>
              <input
                type="radio"
                name="pick-mode"
                value={item.value}
                checked={mode === item.value}
                onChange={() => setMode(item.value)}
              />
              <b>{item.label}</b>
              <small>{item.hint}</small>
            </label>
          ))}
        </div>
        <p className="dash-help">You can invite up to {MAX_OPEN_INVITES} players for this event. Confirming a pair closes the other invites.</p>
      </fieldset>

      {error ? <p className="err" role="alert">{error}</p> : null}
      {full ? (
        <p className="dash-help is-warn" role="status">
          You have {MAX_OPEN_INVITES} invites waiting. Cancel one in Pair invites to invite someone else.
        </p>
      ) : null}
      {sentTo ? (
        <p className="ok dash-sent" role="status">
          Invite sent to {sentTo}. Add another player, or wait for answers.
        </p>
      ) : null}

      <div className="dash-join-foot">
        <button className="btn on" type="submit" disabled={sending || !available || full || !chosen} aria-busy={sending}>
          {sending ? <LoaderInline label="Sending invite" /> : available ? `Send invite to ${firstName}` : 'Send pair invite'}
        </button>
        {invited.length ? (
          <button type="button" className="btn o" onClick={onDone}>See my invites</button>
        ) : null}
        <p className="dash-hint">They answer in their dashboard. Once your pair is confirmed, you upload the payment.</p>
      </div>
    </form>
  );
}

// Where a team is: paired, payment sent, approved by the club.
function TeamSteps({ status }) {
  const steps = ['Paired', 'Payment', 'Club approval'];
  let at = 1; // index of the step in progress
  if (status === 'awaiting_approval') at = 2;
  if (status === 'approved') at = 3;
  return (
    <ol className="dash-steps" aria-label="Registration steps">
      {steps.map((label, i) => {
        let state = '';
        if (i < at) state = 'is-done';
        else if (i === at) state = status === 'rejected' ? 'is-warn' : 'is-now';
        return (
          <li key={label} className={state}>
            <span className="dash-steps-dot" aria-hidden="true">{i < at ? <Icon name="check" /> : i + 1}</span>
            <span>{label}</span>
            {state === 'is-done' ? <span className="sr-only"> (done)</span> : null}
            {state === 'is-now' || state === 'is-warn' ? <span className="sr-only"> (current step)</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

// Same rules as the server (backend/src/uploads.js), checked here so a wrong file fails at once.
const SHOT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const SHOT_MAX = 5 * 1024 * 1024;

function fileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function PaymentBox({ team, event, onUpdated }) {
  const total = Number(team.amountDue || 0);
  const perPlayer = total / 2;
  // Each tournament can have its own account; the site-wide one is the fallback.
  const own = event?.payment && (event.payment.account || event.payment.bank) ? event.payment : null;
  const payTo = own || SITE.payment;
  const inputId = `shot-${team.id}`;
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [dragging, setDragging] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(next) {
    if (!next) return;
    if (!SHOT_TYPES.includes(next.type)) {
      setError('Choose an image: JPG, PNG or WEBP.');
      return;
    }
    if (next.size > SHOT_MAX) {
      setError(`This image is ${fileSize(next.size)}. Choose one under 5 MB.`);
      return;
    }
    setError('');
    setFile(next);
  }

  function clear() {
    setFile(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  }

  const dragProps = busy ? {} : {
    onDragEnter: (e) => { e.preventDefault(); setDragging(true); },
    onDragOver: (e) => { e.preventDefault(); setDragging(true); },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); },
    onDrop: (e) => {
      e.preventDefault();
      setDragging(false);
      choose(e.dataTransfer.files?.[0]);
    },
  };

  // A screenshot copied to the clipboard can be pasted straight into the form.
  function onPaste(e) {
    if (busy) return;
    const image = [...(e.clipboardData?.files || [])].find((item) => item.type.startsWith('image/'));
    if (!image) return;
    e.preventDefault();
    choose(image);
  }

  async function submit(e) {
    e.preventDefault();
    if (!file) {
      setError('Choose your payment screenshot first.');
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      body.append('screenshot', file);
      if (note.trim()) body.append('note', note.trim());
      const response = await fetch(`/api/me/teams/${team.id}/payment`, { method: 'POST', body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || 'Upload failed. Please try again.');
        return;
      }
      onUpdated(data.team);
    } catch {
      setError("We can't reach the server right now. Please try again in a minute.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="dash-pay" onSubmit={submit} onPaste={onPaste} noValidate>
      <div className="dash-pay-head">
        <p className="rk">{team.status === 'rejected' ? 'Upload the payment again' : 'Payment'}</p>
        {total ? (
          <p className="dash-pay-amount">
            <b>{money(total)}</b>
            <span>{money(perPlayer)} × 2 players</span>
          </p>
        ) : null}
      </div>
      {payTo ? (
        <dl className="dash-pay-to">
          {payTo.bank ? <div><dt>Bank</dt><dd>{payTo.bank}</dd></div> : null}
          {payTo.title ? <div><dt>Account title</dt><dd>{payTo.title}</dd></div> : null}
          {payTo.account ? <div><dt>Account / IBAN</dt><dd>{payTo.account}</dd></div> : null}
          {payTo.note ? <div className="dash-pay-to-note"><dt>Note</dt><dd>{payTo.note}</dd></div> : null}
        </dl>
      ) : null}

      <div className="dash-pay-field">
        <span className="dash-pay-label" id={`${inputId}-label`}>Payment screenshot</span>
        <div className="dash-pay-upload" {...dragProps}>
          <input
            ref={inputRef}
            id={inputId}
            className="sr-only dash-file-input"
            type="file"
            accept={SHOT_TYPES.join(',')}
            disabled={busy}
            aria-labelledby={`${inputId}-label`}
            aria-describedby={`${inputId}-hint`}
            aria-invalid={error && !file ? 'true' : 'false'}
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {file ? (
            <div className={`dash-file${dragging ? ' is-drag' : ''}`}>
              {preview ? <img src={preview} alt="Your payment screenshot" /> : <span className="dash-file-thumb"><Icon name="image" /></span>}
              <div className="dash-file-info">
                <strong title={file.name}>{file.name}</strong>
                <span><Icon name="check" />{fileSize(file.size)} · Ready to send</span>
              </div>
              <div className="dash-file-actions">
                <button type="button" className="btn o" disabled={busy} onClick={() => inputRef.current?.click()}>Change</button>
                <button type="button" className="dash-icon-btn" disabled={busy} onClick={clear} aria-label="Remove screenshot">
                  <Icon name="close" />
                </button>
              </div>
            </div>
          ) : (
            <label
              htmlFor={inputId}
              className={`dash-drop${dragging ? ' is-drag' : ''}${error ? ' is-invalid' : ''}`}
            >
              <span className="dash-drop-icon" aria-hidden="true"><Icon name="upload" /></span>
              <span className="dash-drop-copy">
                <strong>Upload your payment screenshot</strong>
                <span id={`${inputId}-hint`}>
                  <span className="dash-drop-drag">Drag it here, or click Choose image. </span>
                  JPG, PNG or WEBP, up to 5 MB.
                </span>
              </span>
              <span className="btn o dash-drop-btn" aria-hidden="true">Choose image</span>
            </label>
          )}
        </div>
        {error ? <p className="err dash-pay-err" role="alert">{error}</p> : null}
      </div>

      <div className="dash-pay-field">
        <label htmlFor={`note-${team.id}`}>
          Transaction ID <small>(optional)</small>
        </label>
        <input
          id={`note-${team.id}`}
          value={note}
          maxLength={200}
          disabled={busy}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. TID 0123456789"
        />
      </div>

      <div className="dash-pay-foot">
        <button className="btn on" type="submit" disabled={busy} aria-busy={busy}>
          {busy ? <LoaderInline label="Uploading" /> : <><Icon name="send" /> Submit payment</>}
        </button>
        <p>The club checks it and approves your team. You&apos;ll both get a notification.</p>
      </div>
    </form>
  );
}

function DashboardBody() {
  const { player, logout, signingOut } = useAuth();
  const [teams, setTeams] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');
  const [loading, setLoading] = useState(true);
  const [joiningSlug, setJoiningSlug] = useState('');
  const [busyId, setBusyId] = useState('');
  const [section, setSection] = useState('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifyState, setNotifyState] = useState('idle');
  const [notifyError, setNotifyError] = useState('');
  const [confirmUnpair, setConfirmUnpair] = useState(null);
  const [inviteView, setInviteView] = useState('received');
  const [events, setEvents] = useState(null); // null until loaded
  const [matchData, setMatchData] = useState(null); // { matches, standings }
  const [matchView, setMatchView] = useState('upcoming');
  const [noteFilter, setNoteFilter] = useState('all');
  const [focusId, setFocusId] = useState('');
  const [wantEvent, setWantEvent] = useState(''); // ?event= from a "Register" link on the site
  const seenNoteIds = useRef(null);
  const extrasAt = useRef(0);

  // Tournaments and this player's matches. They change less often than invites, so they load on their own
  // clock: at start, when a tab that shows them opens, and when a tournament or match notification arrives.
  const loadExtras = useCallback(async () => {
    extrasAt.current = Date.now();
    const [eventsRes, matchesRes] = await Promise.all([
      fetch('/api/events', { cache: 'no-store' }).catch(() => null),
      fetch('/api/me/matches', { cache: 'no-store' }).catch(() => null),
    ]);
    if (eventsRes?.ok) {
      const data = await eventsRes.json().catch(() => ({}));
      setEvents([...(data.events || [])].sort((a, b) => new Date(a.start) - new Date(b.start)));
    } else {
      setEvents((prev) => prev || []);
    }
    if (matchesRes?.ok) {
      const data = await matchesRes.json().catch(() => ({}));
      setMatchData({ matches: data.matches || [], standings: data.standings || [] });
    }
  }, []);

  const reload = useCallback(async () => {
    const [teamsRes, noteRes] = await Promise.all([
      fetch('/api/me/teams', { cache: 'no-store' }),
      fetch('/api/me/notifications', { cache: 'no-store' }),
    ]);
    if (teamsRes.status === 401 || noteRes.status === 401) {
      // The session ended on the server (expired, or the password was reset on another device).
      await logout({ reason: 'expired' });
      return;
    }
    const teamsData = await teamsRes.json().catch(() => ({}));
    const noteData = await noteRes.json().catch(() => ({}));
    if (!teamsRes.ok) throw new Error(teamsData.error || 'Could not load teams.');
    const nextNotes = noteData.notifications || [];
    if (seenNoteIds.current) {
      const fresh = nextNotes.filter((note) => !seenNoteIds.current.has(note.id) && !note.readAt);
      if (fresh.length) {
        // On screen, the unread badge and the inbox show it. In a background tab, also show a system
        // notification, with the same tag as the server's push for it, so the two never show twice.
        if (document.visibilityState === 'hidden') {
          const note = fresh[0];
          showLocalNotification(note.title, note.body, `${note.type || 'alert'}-${note.id}`, noteUrl(note)).catch(() => {});
        }
        if (fresh.some((note) => /^(event|match)_/.test(note.type || ''))) loadExtras().catch(() => {});
      }
    }
    seenNoteIds.current = new Set(nextNotes.map((note) => note.id));
    setTeams(teamsData.teams || []);
    setNotifications(nextNotes);
    setUnread(noteData.unread || 0);
  }, [logout, loadExtras]);

  useEffect(() => {
    loadExtras().catch(() => setEvents((prev) => prev || []));
  }, [loadExtras]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await reload();
      } catch (e) {
        if (!cancelled) setError(e.message || 'Could not load dashboard.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [reload]);

  useEffect(() => {
    // A phone notification or a site link opens /dashboard?tab=…&view=…&focus=…&event=…: start on that tab,
    // scroll to the card it is about, then tidy the address.
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    if (!tab) return;
    if (NAV.some((item) => item.id === tab)) setSection(tab);
    const view = params.get('view');
    if (view === 'sent' || view === 'received') setInviteView(view);
    const focus = params.get('focus');
    if (focus && /^[a-z]+-[\w-]+$/.test(focus)) setFocusId(focus);
    const event = params.get('event');
    if (event && /^[a-z0-9-]+$/.test(event)) setWantEvent(event);
    window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);

  // Scroll to the card a notification is about and flash it. The card may appear only after data loads,
  // so this looks again for a couple of seconds.
  useEffect(() => {
    if (!focusId || loading) return undefined;
    let tries = 0;
    let timer;
    const find = () => {
      const node = document.getElementById(focusId);
      if (node) {
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        node.classList.add('is-focus');
        setTimeout(() => node.classList.remove('is-focus'), 2600);
        setFocusId('');
        return;
      }
      tries += 1;
      if (tries < 12) timer = setTimeout(find, 200);
      else setFocusId('');
    };
    timer = setTimeout(find, 60);
    return () => clearTimeout(timer);
  }, [focusId, section, loading, teams, matchData, events, inviteView, matchView]);

  // Tabs that show tournaments or matches refresh them when opened (at most every 20 seconds).
  useEffect(() => {
    if (!['overview', 'events', 'register', 'matches'].includes(section)) return;
    if (Date.now() - extrasAt.current > 20000) loadExtras().catch(() => {});
  }, [section, loadExtras]);

  useEffect(() => {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'granted') setNotifyState('on');
    else if (Notification.permission === 'denied') setNotifyState('blocked');
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      reload().catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, [reload]);

  async function enableAlerts() {
    setNotifyState('busy');
    setNotifyError('');
    let permission;
    try {
      // Only the browser's dialog is awaited, so the button reacts as soon as the player answers.
      permission = await requestNotificationPermission();
    } catch (error) {
      setNotifyState('idle');
      setNotifyError(friendlyPushError(error));
      return;
    }
    if (permission === 'denied') {
      setNotifyState('blocked');
      return;
    }
    if (permission !== 'granted') {
      setNotifyState('idle');
      return;
    }
    setNotifyState('on');
    setFlash("Alerts are on. You'll get pair invites and payment updates on this device.");
    // Registering with the push service can take a few seconds; it finishes in the background.
    ensurePushSubscription({ force: true }).catch((error) => {
      setFlash('');
      setNotifyState('idle');
      setNotifyError(friendlyPushError(error));
    });
  }

  async function markRead() {
    await fetch('/api/me/notifications/read', { method: 'POST' });
    setUnread(0);
    setNotifications((rows) => rows.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
  }

  // Opening a notification marks it read and goes to what it is about.
  function openNote(note) {
    if (!note.readAt) {
      setNotifications((rows) => rows.map((n) => (n.id === note.id ? { ...n, readAt: new Date().toISOString() } : n)));
      setUnread((n) => Math.max(0, n - 1));
      fetch(`/api/me/notifications/${note.id}/read`, { method: 'POST' })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => { if (data && typeof data.unread === 'number') setUnread(data.unread); })
        .catch(() => {});
    }
    const target = playerTarget(note.type, note.data || {});
    if (target.tab === 'alerts') return;
    if (target.tab === 'matches') setMatchView(note.type === 'match_result' ? 'results' : 'upcoming');
    go(target.tab, target.view || undefined);
    if (target.focus) setFocusId(target.focus);
  }

  async function respond(teamId, action) {
    const before = teams.find((row) => row.id === teamId);
    setBusyId(`${action}-${teamId}`);
    setFlash('');
    setError('');
    try {
      const response = await fetch(`/api/me/teams/${teamId}/${action}`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        await logout({ reason: 'expired' });
        return;
      }
      if (!response.ok) {
        setError(data.error || 'Something went wrong. Please try again.');
        reload().catch(() => {});
        return;
      }
      const sender = firstNameOf(before?.captain?.name);
      if (action === 'accept' && data.saidYes) {
        if (data.team) setTeams((rows) => rows.map((row) => (row.id === data.team.id ? data.team : row)));
        setFlash(`You said yes. ${sender} will pick their pair, and you'll get a notification.`);
      } else if (action === 'accept') {
        const accepted = data.team;
        // Confirming a pair closes both players' other open invites for the event, sent and received.
        setTeams((rows) => rows.map((row) => {
          if (accepted && row.id === accepted.id) return accepted;
          if (accepted && row.eventSlug === accepted.eventSlug && row.status === 'awaiting_partner') {
            // Same reasons the server records: an invite this player sent, or one someone else sent them.
            return { ...row, status: 'cancelled', closedReason: row.captainId === player.id ? 'captain_paired' : 'partner_paired' };
          }
          return row;
        }));
        setFlash(`You're paired with ${before?.captain?.name || 'your pair'}. ${sender} uploads the payment next.${data.closedInvites ? ' Your other invites for this event were closed.' : ''}`);
        go('teams');
      } else {
        if (data.team) setTeams((rows) => rows.map((row) => (row.id === data.team.id ? data.team : row)));
        setFlash(before?.respondedAt ? 'You took back your yes.' : 'Invite declined.');
      }
      reload().catch(() => {});
    } catch {
      setError("We can't reach the server right now. Please try again in a minute.");
    } finally {
      setBusyId('');
    }
  }

  // "I'll choose" mode: the sender picks one of the players who said yes.
  async function pick(team) {
    setBusyId(`pick-${team.id}`);
    setFlash('');
    setError('');
    try {
      const response = await fetch(`/api/me/teams/${team.id}/pick`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        await logout({ reason: 'expired' });
        return;
      }
      if (!response.ok) {
        setError(data.error || 'Could not pick your pair. Please try again.');
        reload().catch(() => {});
        return;
      }
      setTeams((rows) => rows.map((row) => {
        if (row.id === team.id) return data.team || { ...row, status: 'awaiting_payment' };
        if (row.eventSlug === team.eventSlug && row.status === 'awaiting_partner') {
          const reason = row.captainId !== player.id ? 'partner_paired' : row.respondedAt ? 'not_picked' : 'captain_paired';
          return { ...row, status: 'cancelled', closedReason: reason };
        }
        return row;
      }));
      setFlash(`You're paired with ${team.partner?.name || 'your pair'}. Upload the payment to register your team.`);
      go('teams');
      reload().catch(() => {});
    } catch {
      setError("We can't reach the server right now. Please try again in a minute.");
    } finally {
      setBusyId('');
    }
  }

  // First to accept, or "I'll choose", for all of this player's open invites to an event.
  async function setInviteMode(slug, mode) {
    setBusyId(`mode-${slug}`);
    setFlash('');
    setError('');
    try {
      const response = await fetch('/api/me/invites/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: slug, mode }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        await logout({ reason: 'expired' });
        return;
      }
      if (!response.ok) {
        setError(data.error || 'Could not change how your pair is picked.');
        return;
      }
      setTeams((rows) => rows.map((row) => (
        row.eventSlug === slug && row.captainId === player.id && row.status === 'awaiting_partner' ? { ...row, pickMode: mode } : row
      )));
      setFlash(mode === 'choose'
        ? "Players who accept will say yes, and you pick your pair from them."
        : 'The first player to accept becomes your pair.');
    } catch {
      setError("We can't reach the server right now. Please try again in a minute.");
    } finally {
      setBusyId('');
    }
  }

  async function unpair(team) {
    setBusyId(`cancel-${team.id}`);
    setFlash('');
    setError('');
    try {
      const response = await fetch(`/api/me/teams/${team.id}/cancel`, { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        await logout({ reason: 'expired' });
        return;
      }
      if (!response.ok) {
        setError(data.error || 'Could not unpair. Please try again.');
        return;
      }
      setConfirmUnpair(null);
      // Drop the card at once; the reload below brings in anything else that changed.
      setTeams((rows) => rows.map((row) => (row.id === team.id
        ? (data.team || { ...row, status: 'cancelled', closedReason: team.status === 'awaiting_partner' ? 'withdrawn' : 'unpaired' })
        : row)));
      setFlash(team.status === 'awaiting_partner'
        ? 'Invite cancelled. You can invite someone else now.'
        : "You're unpaired. You can register for this event again with a new pair.");
      reload().catch(() => {});
    } catch {
      setError("We can't reach the server right now. Please try again in a minute.");
    } finally {
      setBusyId('');
    }
  }

  function go(id, view) {
    setSection(id);
    setMenuOpen(false);
    if (id !== 'register') setJoiningSlug('');
    if (id === 'invites') {
      // Open on what needs attention: invites to answer first, otherwise the ones this player sent.
      const toAnswer = teams.some((t) => t.partnerId === player.id && isOpenInvite(t) && !t.respondedAt);
      const toPickNow = teams.some((t) => t.captainId === player.id && saidYes(t));
      const hasSent = teams.some((t) => t.captainId === player.id);
      setInviteView(view || (toPickNow ? 'sent' : toAnswer || !hasSent ? 'received' : 'sent'));
    }
  }

  function startJoin(slug) {
    setSection('register');
    setJoiningSlug(slug);
    setMenuOpen(false);
  }

  const eventsBySlug = useMemo(() => new Map((events || []).map((event) => [event.slug, event])), [events]);

  // "Register" on the site links to /dashboard?tab=register&event=slug: open that form once data is in.
  useEffect(() => {
    if (!wantEvent || loading || events === null) return;
    const event = eventsBySlug.get(wantEvent);
    const taken = teams.some((t) => t.eventSlug === wantEvent && TAKEN.includes(t.status));
    setWantEvent('');
    if (event && eventPhase(event) === 'open' && !taken) {
      setSection('register');
      setJoiningSlug(wantEvent);
    } else if (event) {
      setSection('events');
      setFocusId(`event-${wantEvent}`);
    }
  }, [wantEvent, loading, events, eventsBySlug, teams]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('dash-menu-open');
    return () => {
      document.body.style.overflow = prev;
      document.body.classList.remove('dash-menu-open');
    };
  }, [menuOpen]);

  const notesShown = notifications.filter((note) => {
    if (noteFilter === 'all') return true;
    if (noteFilter === 'unread') return !note.readAt;
    const group = NOTE_GROUPS.find((item) => item.id === noteFilter);
    return group?.test ? group.test(note.type || '') : true;
  });
  // The list refreshes on its own: only changing the filter folds it back to the first page.
  const notePager = useShowMore(notesShown, { pageSize: 30, resetKey: noteFilter });

  if (loading) return <DashboardSkeleton label="Loading your hub" />;
  if (error && teams.length === 0) {
    return <p className="err dsh-error" role="alert">{error}</p>;
  }

  // The pair that holds this player's place in an event. Open invites, sent or received, don't: a player
  // can invite several players, and confirming one pair closes the other invites.
  const holdsPlace = (t) => TAKEN.includes(t.status);
  const blockedEvents = new Set(teams.filter(holdsPlace).map((t) => t.eventSlug));
  const allEvents = events || [];
  const openEvents = allEvents.filter((event) => eventPhase(event) === 'open' && !blockedEvents.has(event.slug));
  const featured = openEvents[0] || null;
  const firstName = player.name.trim().split(/\s+/)[0] || player.name;
  // Invites waiting for this player's answer, and players who said yes and wait for this player to pick.
  const pendingInvites = teams.filter((t) => isOpenInvite(t) && t.partnerId === player.id && !t.respondedAt);
  const toPick = teams.filter((t) => saidYes(t) && t.captainId === player.id);
  const sentWaiting = teams.filter((t) => isOpenInvite(t) && t.captainId === player.id);
  const inviteBadge = pendingInvites.length + toPick.length;
  // A team is a confirmed pair. Open invites, sent or received, live in Pair invites.
  const myTeams = teams.filter(holdsPlace);
  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const approvedCount = myTeams.filter((t) => t.status === 'approved').length;
  const currentNav = NAV.find((item) => item.id === section) || NAV[0];
  const myMatches = matchData?.matches || [];
  const nextMatch = myMatches.find((m) => m.status === 'live') || myMatches.find((m) => m.status === 'scheduled') || null;
  const upcomingCount = myMatches.filter((m) => m.status === 'scheduled' || m.status === 'live').length;
  // Pairs whose entry fee this player has to upload (the captain pays for both).
  const toPay = myTeams.filter((t) => t.captainId === player.id && (t.status === 'awaiting_payment' || t.status === 'rejected'));

  return (
    <div className={`dsh ${menuOpen ? 'is-open' : ''}`}>
      <button
        type="button"
        className="dsh-backdrop"
        aria-label="Close menu"
        onClick={() => setMenuOpen(false)}
      />

      <aside className="dsh-side" aria-label="Dashboard menu">
        <div className="dsh-side-head">
          <div className="dsh-side-top">
            <PlayerAvatar player={player} name={player.name} />
            <div className="dsh-side-user">
              <p className="rk">Player</p>
              <strong>{firstName}</strong>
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
              {item.id === 'alerts' && unread > 0 ? <em>{unread}</em> : null}
              {item.id === 'invites' && inviteBadge > 0 ? <em>{inviteBadge}</em> : null}
              {item.id === 'payments' && toPay.length > 0 ? <em>{toPay.length}</em> : null}
              {item.id === 'matches' && upcomingCount > 0 ? <small>{upcomingCount}</small> : null}
            </button>
          ))}
        </nav>

        <div className="dsh-side-foot">
          <Link href="/install" className="dsh-side-link" onClick={() => setMenuOpen(false)}>
            <Icon name="download" />
            <span>Install app</span>
          </Link>
          <Link href="/" className="dsh-side-link" onClick={() => setMenuOpen(false)}>
            <Icon name="back" />
            <span>Back to site</span>
          </Link>
          <button type="button" className="btn o dsh-logout" onClick={() => logout()} disabled={signingOut} aria-busy={signingOut}>
            {signingOut ? <LoaderInline label="Logging out" /> : (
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
            <p className="rk">Dashboard</p>
            <h1>{currentNav.label}</h1>
          </div>
          <div className="dsh-stats">
            <span><b>{approvedCount}</b> approved</span>
            <span><b>{unread}</b> alerts</span>
            <span><b>{openEvents.length}</b> open</span>
          </div>
        </div>

        {flash ? <p className="ok dash-flash" role="status">{flash}</p> : null}
        {error ? <p className="err dash-flash" role="alert">{error}</p> : null}
        {section === 'overview' ? (
          <div className="dsh-grid">
            <section className="glass dash-panel">
              <div className="dash-panel-head">
                <div>
                  <p className="rk">Welcome</p>
                  <h3>Hi, {firstName}</h3>
                </div>
              </div>
              <div className="dash-kpis">
                <button type="button" onClick={() => go('teams')}><span>Teams</span><b>{myTeams.length}</b><small>{approvedCount} approved</small></button>
                <button type="button" onClick={() => go('matches')}><span>Matches</span><b>{upcomingCount}</b><small>coming up</small></button>
                <button type="button" onClick={() => go('alerts')}><span>Notifications</span><b>{unread}</b><small>unread</small></button>
                <button type="button" onClick={() => go('events')}><span>Tournaments</span><b>{openEvents.length}</b><small>open to enter</small></button>
              </div>
              <div className="dsh-quick">
                <button type="button" className="btn on" onClick={() => go('register')}>Register</button>
                <button type="button" className="btn o" onClick={() => go('teams')}>My teams</button>
                <button type="button" className="btn o" onClick={() => go('matches')}>My matches</button>
              </div>
            </section>

            {toPay.length > 0 ? (
              <section className="glass dash-panel">
                <div className="dash-panel-head">
                  <div>
                    <p className="rk">Action needed</p>
                    <h3>Entry fee to pay</h3>
                  </div>
                </div>
                <ul className="dash-regs">
                  {toPay.map((team) => (
                    <li key={`pay-${team.id}`}>
                      <div className="dash-reg-main">
                        <strong>{team.status === 'rejected' ? 'Upload the payment again' : `${money(team.amountDue)} for you and ${firstNameOf(team.partner?.name)}`}</strong>
                        <span>{team.eventName} · {team.categoryLabel}</span>
                      </div>
                      <button type="button" className="btn on" onClick={() => { go('teams'); setFocusId(`team-${team.id}`); }}>Upload payment</button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {inviteBadge > 0 ? (
              <section className="glass dash-panel">
                <div className="dash-panel-head">
                  <div>
                    <p className="rk">Action needed</p>
                    <h3>Pair invites</h3>
                  </div>
                </div>
                <ul className="dash-regs">
                  {toPick.map((team) => (
                    <li key={`pick-${team.id}`}>
                      <div className="dash-reg-main">
                        <strong>{team.partner?.name} said yes</strong>
                        <span>{team.eventName} · {team.categoryLabel}</span>
                      </div>
                      <PickButton team={team} busyId={busyId} onPick={pick} />
                    </li>
                  ))}
                  {pendingInvites.map((team) => (
                    <li key={team.id}>
                      <div className="dash-reg-main">
                        <strong>{team.captain?.name} invited you</strong>
                        <span>{team.eventName} · {team.categoryLabel}</span>
                      </div>
                      <InviteAnswer team={team} busyId={busyId} onRespond={respond} />
                    </li>
                  ))}
                </ul>
                <button type="button" className="dash-link-btn dash-panel-more" onClick={() => go('invites')}>
                  See all pair invites
                </button>
              </section>
            ) : null}

            <NextMatchCard match={nextMatch} onOpen={(match) => { setMatchView('upcoming'); go('matches'); setFocusId(`match-${match.id}`); }} />

            {featured ? (
              <section className="glass dash-focus">
                <div className="dash-focus-copy">
                  <p className="rk">Open event</p>
                  <h3>{featured.name}</h3>
                  <p>{featured.summary}</p>
                  <ul className="dash-focus-facts">
                    <li>{fmtRange(featured)}</li>
                    {featured.venue ? <li>{featured.venue}</li> : null}
                    <li>{feeLine(featured)}</li>
                    {featured.categories?.length ? <li>{featured.categories.map((c) => c.label).join(' · ')}</li> : null}
                  </ul>
                </div>
                <div className="dash-focus-actions">
                  <span className="dash-badge open">Open</span>
                  <button className="btn on" type="button" onClick={() => startJoin(featured.slug)}>
                    Register with pair
                  </button>
                </div>
              </section>
            ) : null}
          </div>
        ) : null}

        {section === 'alerts' ? (
          <section className="glass dash-panel">
            <div className="dash-panel-head">
              <div>
                <p className="rk">Inbox</p>
                <h3>Notifications</h3>
              </div>
              <div className="dash-invite-actions">
                {pushSupported() && (notifyState === 'idle' || notifyState === 'busy') ? (
                  <button type="button" className="btn on" onClick={enableAlerts} disabled={notifyState === 'busy'}>
                    {notifyState === 'busy' ? <LoaderInline label="Waiting for your answer" /> : 'Turn on alerts'}
                  </button>
                ) : null}
                {unread > 0 ? (
                  <button type="button" className="btn o" onClick={markRead}>Mark all read</button>
                ) : null}
              </div>
            </div>
            {notifyError ? <p className="err" role="alert">{notifyError}</p> : null}
            {notifyState === 'blocked' ? (
              <p className="dash-hint">Alerts are blocked for this site. To get them, allow notifications in your browser settings.</p>
            ) : null}
            {notifications.length > 0 ? (
              <div className="dash-chips" role="group" aria-label="Filter notifications">
                {NOTE_GROUPS.map((group) => {
                  const n = group.id === 'all' ? notifications.length
                    : group.id === 'unread' ? unread
                      : notifications.filter((note) => group.test(note.type || '')).length;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      className={`dash-chip${noteFilter === group.id ? ' is-on' : ''}`}
                      aria-pressed={noteFilter === group.id}
                      onClick={() => setNoteFilter(group.id)}
                    >
                      {group.label}<small>{n}</small>
                    </button>
                  );
                })}
              </div>
            ) : null}
            {notifications.length === 0 ? (
              <div className="dash-empty-box"><p>No notifications yet. Invites, payments, tournaments and match times show up here.</p></div>
            ) : notesShown.length === 0 ? (
              <div className="dash-empty-box"><p>Nothing here. Try another filter.</p></div>
            ) : (
              <ul className="dash-notes">
                {notePager.shown.map((note) => {
                  const team = note.data?.teamId ? teamsById.get(Number(note.data.teamId)) : null;
                  const isInvite = note.type === 'pair_invite' && team && team.partnerId === player.id;
                  const canAnswer = isInvite && isOpenInvite(team) && !team.respondedAt;
                  const isYes = note.type === 'pair_said_yes' && team && team.captainId === player.id;
                  const canPick = isYes && saidYes(team);
                  const answered = (isInvite && !canAnswer) || (isYes && !canPick) ? inviteOutcome(team, player.id) : null;
                  const canPay = ['pair_accepted', 'pair_confirmed', 'team_rejected'].includes(note.type)
                    && team?.captainId === player.id
                    && (team.status === 'awaiting_payment' || team.status === 'rejected');
                  const target = playerTarget(note.type, note.data || {});
                  const cta = targetLabel(target.tab);
                  return (
                    <li key={note.id} className={`dash-note${note.readAt ? '' : ' is-new'}${cta ? ' is-link' : ''}`}>
                      <button
                        type="button"
                        className="dash-note-open"
                        onClick={() => openNote(note)}
                        aria-label={cta ? `${note.title}. ${cta}` : `${note.title}${note.readAt ? '' : '. Mark as read'}`}
                      >
                        <span className="dash-note-head">
                          <strong>{note.title}</strong>
                          <time dateTime={note.createdAt}>{timeAgo(note.createdAt)}</time>
                        </span>
                        <span className="dash-note-body">{note.body}</span>
                        {cta ? <span className="dash-note-cta">{cta}<Icon name="arrow" /></span> : null}
                      </button>
                      {canAnswer ? <InviteAnswer team={team} busyId={busyId} onRespond={respond} /> : null}
                      {canPick ? <PickButton team={team} busyId={busyId} onPick={pick} /> : null}
                      {answered ? (
                        <p className="dash-note-state">
                          <span className={`dash-badge ${answered.tone}`}>{answered.label}</span>
                          {answered.note}
                        </p>
                      ) : null}
                      {canPay ? (
                        <button type="button" className="btn o" onClick={() => openNote(note)}>Upload payment</button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
            <ShowMore pager={notePager} noun="notifications" />
          </section>
        ) : null}

        {section === 'events' ? (
          events === null ? (
            <section className="glass dash-panel"><p className="dash-hint"><Spinner size="xs" /> Loading tournaments…</p></section>
          ) : allEvents.length === 0 ? (
            <section className="glass dash-panel">
              <div className="dash-empty-box"><p>No tournaments announced yet. You&apos;ll get a notification as soon as one opens.</p></div>
            </section>
          ) : (
            <div className="dash-events">
              {allEvents.map((event) => {
                const phase = eventPhase(event);
                const forEvent = teams.filter((t) => t.eventSlug === event.slug && t.status !== 'cancelled');
                const myTeam = forEvent.find(holdsPlace);
                const invites = forEvent.filter((t) => isOpenInvite(t) && t.partnerId === player.id && !t.respondedAt);
                const sentOpen = forEvent.filter((t) => isOpenInvite(t) && t.captainId === player.id);
                const yesCount = sentOpen.filter(saidYes).length;
                const mate = myTeam ? (myTeam.captainId === player.id ? myTeam.partner : myTeam.captain) : null;
                let you = null;
                if (myTeam) {
                  you = `You're paired with ${mate?.name} · ${STATUS_LABEL[myTeam.status] || myTeam.status}`;
                } else if (yesCount) {
                  you = `${yesCount === 1 ? '1 player' : `${yesCount} players`} said yes. Pick your pair.`;
                } else if (sentOpen.length) {
                  you = sentOpen.length === 1
                    ? `You invited ${sentOpen[0].partner?.name}. Waiting for an answer.`
                    : `You invited ${sentOpen.length} players. Waiting for answers.`;
                } else if (invites.length) {
                  you = invites.length === 1
                    ? `${invites[0].captain?.name} invited you to pair up.`
                    : `${invites.length} players invited you to pair up.`;
                }
                return (
                  <article key={event.slug} id={`event-${event.slug}`} className="glass dash-event">
                    <div className="dash-event-top">
                      <span className="dash-event-date">{fmtRange(event)}</span>
                      <span className={`dash-badge ${phase === 'open' ? 'open' : phase === 'live' ? 'on' : phase === 'cancelled' ? 'no' : ''}`}>{PHASE_LABEL[phase]}</span>
                    </div>
                    <h4>{event.name}</h4>
                    {event.summary ? <p className="dash-event-copy">{event.summary}</p> : null}
                    {event.categories?.length ? (
                      <ul className="dash-event-cats">
                        {event.categories.map((c) => (
                          <li key={c.key} className={c.spotsLeft === 0 ? 'is-full' : ''}>
                            <b>{c.label}</b>
                            <span>{money(c.fee)} / player{c.spotsLeft === 0 ? ' · Full' : c.spotsLeft !== null && c.spotsLeft !== undefined ? ` · ${c.spotsLeft} spots left` : ''}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <ul className="dash-event-facts">
                      {event.venue ? <li><span>Venue</span><b>{event.venue}</b></li> : null}
                      {event.deadline && phase !== 'cancelled' ? <li><span>Registration closes</span><b>{fmtDay(event.deadline)}</b></li> : null}
                      {event.prize ? <li><span>Prize</span><b>{money(event.prize)}</b></li> : null}
                    </ul>
                    {you ? <p className={`dash-event-you${myTeam ? ' is-in' : ''}`}>{you}</p> : null}
                    <div className="dash-event-actions">
                      {myTeam ? (
                        <button type="button" className="btn o" onClick={() => go('teams')}>View my team</button>
                      ) : null}
                      {!myTeam && sentOpen.length ? (
                        <button type="button" className={`btn ${yesCount ? 'on' : 'o'}`} onClick={() => go('invites', 'sent')}>
                          {yesCount ? 'Pick your pair' : 'View my invites'}
                        </button>
                      ) : null}
                      {!myTeam && !sentOpen.length && invites.length ? (
                        <button type="button" className="btn on" onClick={() => go('invites', 'received')}>
                          {invites.length === 1 ? 'See invite' : 'See invites'}
                        </button>
                      ) : null}
                      {!myTeam && phase === 'open' && sentOpen.length < MAX_OPEN_INVITES ? (
                        <button
                          type="button"
                          className={`btn ${invites.length || sentOpen.length ? 'o' : 'on'}`}
                          onClick={() => startJoin(event.slug)}
                        >
                          {sentOpen.length ? 'Invite another player' : invites.length ? 'Invite someone else' : 'Register with pair'}
                        </button>
                      ) : null}
                      <Link className="dash-quiet dash-event-link" href={`/events/${event.slug}`} target="_blank" rel="noopener">
                        Schedule and details <Icon name="external" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : null}

        {section === 'register' ? (
          <div className="dsh-grid">
            {events === null ? (
              <section className="glass dash-panel"><p className="dash-hint"><Spinner size="xs" /> Loading tournaments…</p></section>
            ) : joiningSlug ? (
              <JoinForm
                key={joiningSlug}
                event={eventsBySlug.get(joiningSlug) || { slug: joiningSlug, name: joiningSlug, categories: [] }}
                invited={sentWaiting.filter((t) => t.eventSlug === joiningSlug)}
                onCancel={() => setJoiningSlug('')}
                onDone={() => go('invites', 'sent')}
                onCreated={(team) => {
                  setFlash('');
                  if (team) {
                    // The sender's other open invites follow the mode chosen with this one.
                    setTeams((rows) => [team, ...rows.filter((row) => row.id !== team.id).map((row) => (
                      row.eventSlug === team.eventSlug && row.captainId === player.id && row.status === 'awaiting_partner'
                        ? { ...row, pickMode: team.pickMode }
                        : row
                    ))]);
                  }
                  reload().catch(() => {});
                }}
              />
            ) : openEvents.length === 0 ? (
              <section className="glass dash-panel">
                <div className="dash-empty-box">
                  <p>No open events to join right now.</p>
                  <Link className="btn o" href="/events">Browse events</Link>
                </div>
              </section>
            ) : (
              openEvents.map((event) => (
                <section key={event.slug} className="glass dash-focus">
                  <div className="dash-focus-copy">
                    <p className="rk">{fmtRange(event)}</p>
                    <h3>{event.name}</h3>
                    <p>Pick a category and invite one or more players by phone. Once your pair is confirmed, you upload the payment.</p>
                    <ul className="dash-focus-facts">
                      {event.venue ? <li>{event.venue}</li> : null}
                      <li>{feeLine(event)}</li>
                      {event.categories?.length ? <li>{event.categories.map((c) => c.label).join(' · ')}</li> : null}
                      {event.deadline ? <li>Closes {fmtDay(event.deadline)}</li> : null}
                    </ul>
                  </div>
                  <div className="dash-focus-actions">
                    <span className="dash-badge open">Open</span>
                    <button className="btn on" type="button" onClick={() => startJoin(event.slug)}>
                      Register with pair
                    </button>
                  </div>
                </section>
              ))
            )}
          </div>
        ) : null}

        {section === 'invites' ? (
          <InvitesPanel
            teams={teams}
            player={player}
            view={inviteView}
            onView={(view) => { setInviteView(view); setConfirmUnpair(null); }}
            busyId={busyId}
            onRespond={respond}
            onPick={pick}
            onTakeBack={(id) => respond(id, 'decline')}
            confirmId={confirmUnpair}
            onConfirm={(id) => { setConfirmUnpair(id); setError(''); }}
            onCancelInvite={unpair}
            onOpenTeams={() => go('teams')}
            onRegister={() => go('register')}
            onInviteMore={startJoin}
            onMode={setInviteMode}
            eventsBySlug={eventsBySlug}
          />
        ) : null}

        {section === 'teams' ? (
          <section className="glass dash-panel">
            <div className="dash-panel-head">
              <div>
                <p className="rk">Entries</p>
                <h3>Tournament teams</h3>
              </div>
              <span className="dash-count">{myTeams.length}</span>
            </div>

            {toPick.length > 0 || pendingInvites.length > 0 || sentWaiting.length > 0 ? (
              <div className="dash-pointer">
                <span>
                  {toPick.length > 0
                    ? `${toPick.length === 1 ? `${toPick[0].partner?.name} said` : `${toPick.length} players said`} yes. Pick your pair.`
                    : pendingInvites.length > 0
                      ? `${pendingInvites.length === 1 ? 'An invite is' : `${pendingInvites.length} invites are`} waiting for your answer.`
                      : sentWaiting.length === 1
                        ? `Waiting for ${sentWaiting[0].partner?.name || 'your pair'} to answer your invite.`
                        : `Waiting for answers to ${sentWaiting.length} invites.`}
                </span>
                <button
                  type="button"
                  className="dash-link-btn"
                  onClick={() => go('invites', toPick.length > 0 ? 'sent' : pendingInvites.length > 0 ? 'received' : 'sent')}
                >
                  {toPick.length > 0 ? 'Pick in Pair invites' : pendingInvites.length > 0 ? 'Answer in Pair invites' : 'See Pair invites'}
                </button>
              </div>
            ) : null}

            {myTeams.length === 0 ? (
              <div className="dash-empty-box">
                <p>No teams yet. A team shows up here once your pair is confirmed.</p>
                <button type="button" className="btn on" onClick={() => go('register')}>Register for an event</button>
              </div>
            ) : (
              <div className="dash-team-list">
                {myTeams.map((team) => {
                  const event = eventsBySlug.get(team.eventSlug);
                  const isCaptain = team.captainId === player.id;
                  const mate = isCaptain ? team.partner : team.captain;
                  const payer = firstNameOf(team.captain?.name);
                  const needsPayment = team.status === 'awaiting_payment' || team.status === 'rejected';
                  // Unpairing is open until the payment goes to the club (the backend checks the same rules).
                  const canUnpair = team.status === 'awaiting_payment' || team.status === 'rejected';
                  const locked = team.status === 'awaiting_approval' || team.status === 'approved';
                  return (
                    <article key={team.id} id={`team-${team.id}`} className="dash-team">
                      <div className="dash-team-top">
                        <div>
                          <strong>{team.eventName}</strong>
                          <span>{team.categoryLabel} · Pair: {mate?.name}</span>
                        </div>
                        <span className={`dash-badge ${team.status === 'approved' ? 'on' : team.status === 'rejected' ? 'no' : 'open'}`}>
                          {STATUS_LABEL[team.status] || team.status}
                        </span>
                      </div>
                      <TeamSteps status={team.status} />
                      {team.status === 'rejected' ? (
                        <p className="dash-warn-box">
                          The club couldn&apos;t confirm the payment.{team.adminNote ? ` Reason: ${team.adminNote}` : ''}
                          {isCaptain ? ' Upload a new screenshot below.' : ` ${payer} needs to upload it again.`}
                        </p>
                      ) : null}
                      {needsPayment && isCaptain ? (
                        <PaymentBox
                          team={team}
                          event={event}
                          onUpdated={(updated) => {
                            if (updated) setTeams((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
                            setFlash(`Payment sent to the club. ${firstNameOf(mate?.name)} has been told, and you'll both get a notification once it's approved.`);
                            reload().catch(() => {});
                          }}
                        />
                      ) : null}
                      {team.status === 'awaiting_payment' && !isCaptain ? (
                        <p className="dash-hint">
                          Waiting for {payer} to upload the payment. You&apos;ll get a notification when it&apos;s sent.
                        </p>
                      ) : null}
                      {team.status === 'awaiting_approval' ? (
                        <p className="dash-hint">
                          Payment sent {inSentence(timeAgo(team.paymentSubmittedAt))}. The club is checking it, and you&apos;ll both get a notification.
                        </p>
                      ) : null}
                      {team.status === 'approved' ? (
                        <p className="ok">
                          Team approved. You&apos;re registered for this tournament
                          {team.amountPaid !== null && team.amountPaid !== undefined ? ` (${money(team.amountPaid)} received)` : ''}.
                        </p>
                      ) : null}
                      {confirmUnpair === team.id ? (
                        <UnpairConfirm
                          team={team}
                          mateName={mate?.name}
                          busyId={busyId}
                          onYes={() => unpair(team)}
                          onNo={() => setConfirmUnpair(null)}
                        />
                      ) : canUnpair ? (
                        <div className="dash-team-foot">
                          <span className="dash-hint">Want to play with someone else?</span>
                          <button type="button" className="dash-unpair" disabled={!!busyId} onClick={() => { setConfirmUnpair(team.id); setError(''); }}>
                            Unpair
                          </button>
                        </div>
                      ) : locked ? (
                        <div className="dash-team-foot">
                          <span className="dash-hint">
                            Your payment is with the club, so pair changes go through them.{' '}
                            <a href={`mailto:${SITE.email}?subject=${encodeURIComponent('Change my pair')}`}>Contact the club</a>
                          </span>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {section === 'matches' ? (
          <MatchesPanel
            data={matchData}
            loading={!matchData}
            view={matchView}
            onView={setMatchView}
          />
        ) : null}

        {section === 'payments' ? (
          <PaymentsPanel
            teams={myTeams}
            player={player}
            onOpenTeam={(team) => { go('teams'); setFocusId(`team-${team.id}`); }}
          />
        ) : null}

        {section === 'profile' ? (
          <div className="dsh-grid">
            <ProfilePanel player={player} />
            <SecurityPanel />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function DashboardClient() {
  return (
    <RequireAuth>
      <DashboardBody />
    </RequireAuth>
  );
}
