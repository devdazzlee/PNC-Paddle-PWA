'use client';
import { useCallback, useEffect, useState } from 'react';
import { timeAgo } from '@/lib/format';
import { fmtDate, fmtDateTime, fmtWhen, money } from '@/lib/eventInfo';
import Icon from '../DashIcon';
import { avatarUrl } from '../PhotoField';
import {
  Badge, Chips, Count, DataTable, ExportButtons, FilterBar, Loading, MATCH_STATUS, PLAYER_STATUS, PanelHead, RANGES, SearchBox,
  SelectFilter, TEAM_STATUS, inRange, matches as search, rangeLabel, useAdmin,
} from './AdminUi';

const SIGN_IN = { password: 'Email', google: 'Google', facebook: 'Facebook' };
const signInText = (list) => (list.length ? list.map((key) => SIGN_IN[key] || key).join(', ') : 'Email');

const EXPORT_COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'status', label: 'Status', value: (p) => PLAYER_STATUS[p.status]?.label || p.status },
  { key: 'signIn', label: 'Signs in with', value: (p) => signInText(p.signIn) },
  { key: 'tournaments', label: 'Tournaments', type: 'number', value: (p) => p.events.length },
  { key: 'entries', label: 'Entries', type: 'number' },
  { key: 'approved', label: 'Approved teams', type: 'number' },
  { key: 'paid', label: 'Paid', type: 'money' },
  { key: 'paidByPartner', label: 'Paid by partner', type: 'money', value: (p) => p.paidByPartner || 0 },
  { key: 'inReview', label: 'In review', type: 'money' },
  { key: 'due', label: 'Due', type: 'money' },
  { key: 'activity', label: 'Last activity', value: (p) => p.lastActivity?.title || '' },
  { key: 'activityAt', label: 'Last activity at', type: 'datetime', value: (p) => p.lastActivity?.at || '' },
  { key: 'lastSeenAt', label: 'Last seen', type: 'datetime' },
  { key: 'lastLoginAt', label: 'Last login', type: 'datetime' },
  { key: 'joinedAt', label: 'Joined', type: 'datetime' },
];

function Initials({ player }) {
  const src = avatarUrl(player.avatar);
  const letters = player.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase() || 'P';
  return (
    <span className="adm-avatar" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" /> : letters}
    </span>
  );
}

function PlayerDetail({ id, onClose }) {
  const { api } = useAdmin();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setData(null);
    setError('');
    api(`/api/admin/players/${id}`).then(({ response, data: body }) => {
      if (!alive || !response) return;
      if (response.ok) setData(body);
      else setError(body.error || 'Could not load the player.');
    }).catch(() => alive && setError('Could not load the player.'));
    return () => { alive = false; };
  }, [api, id]);

  return (
    <section className="glass dash-panel adm-player" id={`player-${id}`} aria-live="polite">
      <PanelHead kicker="Player" title={data?.player.name || 'Loading…'}>
        <button type="button" className="dash-icon-btn" onClick={onClose} aria-label="Close player"><Icon name="close" /></button>
      </PanelHead>
      {error ? <p className="err">{error}</p> : null}
      {!data && !error ? <Loading label="Loading the player…" /> : null}
      {data ? (
        <>
          <dl className="adm-facts adm-player-facts">
            <div><dt>Phone</dt><dd><b><a href={`tel:${data.player.phone}`}>{data.player.phone}</a></b></dd></div>
            <div><dt>Email</dt><dd><b><a href={`mailto:${data.player.email}`}>{data.player.email}</a></b></dd></div>
            <div><dt>Signs in with</dt><dd><b>{signInText(data.player.signIn)}</b></dd></div>
            <div><dt>Joined</dt><dd><b>{fmtDateTime(data.player.joinedAt)}</b></dd></div>
            <div><dt>Last login</dt><dd><b>{data.player.lastLoginAt ? fmtDateTime(data.player.lastLoginAt) : 'Not recorded'}</b></dd></div>
            <div><dt>Last seen</dt><dd><b>{data.player.lastSeenAt ? `${timeAgo(data.player.lastSeenAt)} · ${fmtDateTime(data.player.lastSeenAt)}` : 'Not recorded'}</b></dd></div>
          </dl>

          <h4 className="adm-sub">Entries ({data.teams.length})</h4>
          {data.teams.length ? (
            <ul className="adm-mini-list">
              {data.teams.map((team) => {
                const mate = team.captainId === data.player.id ? team.partner : team.captain;
                return (
                  <li key={team.id}>
                    <div>
                      <strong>{team.eventName} · {team.categoryLabel}</strong>
                      <span>
                        {team.captainId === data.player.id ? 'Invited' : 'Invited by'} {mate?.name || 'a player'} · {fmtDate(team.createdAt)}
                        {team.amountPaid !== null && team.amountPaid !== undefined ? ` · ${money(team.amountPaid)} received` : ''}
                      </span>
                    </div>
                    <Badge status={team.status} map={TEAM_STATUS} />
                  </li>
                );
              })}
            </ul>
          ) : <p className="dash-hint">No invites or pairs yet.</p>}

          <h4 className="adm-sub">Matches ({data.matches.length})</h4>
          {data.matches.length ? (
            <ul className="adm-mini-list">
              {data.matches.map((match) => (
                <li key={match.id}>
                  <div>
                    <strong>{match.teamA.name} vs {match.teamB.name}</strong>
                    <span>{fmtWhen(match.startsAt)}{match.court ? ` · Court ${match.court}` : ''} · {match.eventName}{match.score ? ` · ${match.score}` : ''}</span>
                  </div>
                  <Badge status={match.status} map={MATCH_STATUS} />
                </li>
              ))}
            </ul>
          ) : <p className="dash-hint">No matches yet.</p>}

          <h4 className="adm-sub">Activity</h4>
          {data.notifications.length ? (
            <ol className="adm-timeline">
              {data.notifications.map((note) => (
                <li key={note.id}>
                  <time dateTime={note.createdAt}>{fmtDateTime(note.createdAt)}</time>
                  <strong>{note.title}</strong>
                  <span>{note.body}</span>
                </li>
              ))}
            </ol>
          ) : <p className="dash-hint">Nothing yet.</p>}
        </>
      ) : null}
    </section>
  );
}

export default function PlayersTab({ initial = {} }) {
  const { api } = useAdmin();
  const [players, setPlayers] = useState(null);
  const [status, setStatus] = useState('all');
  const [signIn, setSignIn] = useState('all');
  const [money_, setMoney] = useState('all');
  const [range, setRange] = useState('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(initial.focus?.startsWith('player-') ? Number(initial.focus.slice(7)) : null);

  const load = useCallback(async () => {
    const { response, data } = await api('/api/admin/players');
    if (response?.ok) setPlayers(data.players || []);
    else if (response) setPlayers((prev) => prev || []);
  }, [api]);
  useEffect(() => { load().catch(() => setPlayers((prev) => prev || [])); }, [load]);

  useEffect(() => {
    if (!openId || !players) return;
    const timer = setTimeout(() => document.getElementById(`player-${openId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return () => clearTimeout(timer);
  }, [openId, players]);

  const all = players || [];
  const counts = Object.fromEntries(Object.keys(PLAYER_STATUS).map((key) => [key, all.filter((p) => p.status === key).length]));
  const rows = all.filter((p) => (status === 'all' || p.status === status)
    && (signIn === 'all' || (signIn === 'password' ? p.signIn.includes('password') : p.signIn.includes(signIn)))
    && (money_ === 'all' || (money_ === 'paid' ? (p.paid > 0 || p.paidByPartner > 0) : money_ === 'due' ? p.due > 0 : money_ === 'review' ? p.inReview > 0 : (!p.paid && !p.paidByPartner)))
    && inRange(p.joinedAt, range)
    && search(query, [p.name, p.email, p.phone]));
  const totalPaid = rows.reduce((sum, p) => sum + p.paid, 0);

  const columns = [
    {
      key: 'player', label: 'Player', primary: true,
      render: (p) => (
        <span className="adm-who">
          <Initials player={p} />
          <span><b>{p.name}</b><small>{p.phone} · {p.email}</small></span>
        </span>
      ),
    },
    { key: 'status', label: 'Status', render: (p) => <Badge status={p.status} map={PLAYER_STATUS} /> },
    { key: 'signin', label: 'Sign-in', render: (p) => signInText(p.signIn) },
    { key: 'entries', label: 'Entries', className: 'is-num', render: (p) => `${p.approved}/${p.entries}` },
    {
      key: 'paid', label: 'Paid', className: 'is-num',
      render: (p) => (<>
        {p.paid ? <b>{money(p.paid)}</b> : p.paidByPartner ? <b>{money(p.paidByPartner)}</b> : '–'}
        {p.paidByPartner ? <small className="is-ok">{p.paid ? `+ ${money(p.paidByPartner)} ` : ''}paid by partner</small> : null}
        {p.due ? <small className="is-due">{money(p.due)} due</small> : p.inReview ? <small>{money(p.inReview)} in review</small> : null}</>),
    },
    { key: 'last', label: 'Last activity', render: (p) => (p.lastActivity ? (<>{p.lastActivity.title}<small>{timeAgo(p.lastActivity.at)}</small></>) : <small>None yet</small>) },
    { key: 'seen', label: 'Last seen', render: (p) => (p.lastSeenAt ? timeAgo(p.lastSeenAt) : '–') },
    { key: 'joined', label: 'Joined', render: (p) => fmtDate(p.joinedAt) },
  ];

  const statusChips = [
    { value: 'all', label: 'All', count: all.length },
    ...Object.entries(PLAYER_STATUS).map(([value, item]) => ({ value, label: item.label, count: counts[value] })),
  ];

  return (
    <div className="adm-stack">
      <section className="glass dash-panel">
        <PanelHead kicker="Accounts" title="Players">
          <ExportButtons
            name="players"
            title="Players"
            filters={[
              { label: 'Status', value: status !== 'all' ? PLAYER_STATUS[status]?.label : '' },
              { label: 'Sign-in', value: signIn !== 'all' ? SIGN_IN[signIn] : '' },
              { label: 'Money', value: { paid: 'Paid', due: 'Payment due', review: 'In review', none: 'Nothing paid' }[money_] },
              { label: 'Joined', value: range !== 'all' ? rangeLabel(range) : '' },
              { label: 'Search', value: query.trim() },
            ]}
            columns={EXPORT_COLUMNS}
            rows={rows}
            totals={{ keys: ['entries', 'approved', 'paid', 'inReview', 'due'] }}
            summary={[{ label: 'Players', value: rows.length }, { label: 'Paid', value: money(totalPaid) }]}
          />
        </PanelHead>
        <Chips label="Filter by status" value={status} onChange={setStatus} options={statusChips} />
        <FilterBar>
          <SearchBox value={query} onChange={setQuery} placeholder="Search name, phone or email" />
          <SelectFilter
            label="Sign-in"
            value={signIn}
            onChange={setSignIn}
            options={[{ value: 'all', label: 'Any method' }, { value: 'password', label: 'Email and password' }, { value: 'google', label: 'Google' }, { value: 'facebook', label: 'Facebook' }]}
          />
          <SelectFilter
            label="Money"
            value={money_}
            onChange={setMoney}
            options={[{ value: 'all', label: 'Anyone' }, { value: 'paid', label: 'Has paid' }, { value: 'review', label: 'Payment in review' }, { value: 'due', label: 'Payment due' }, { value: 'none', label: 'Nothing paid' }]}
          />
          <SelectFilter label="Joined" value={range} onChange={setRange} options={RANGES.map((r) => ({ value: r.id, label: r.label }))} />
        </FilterBar>
        {players === null ? <Loading label="Loading players…" /> : (
          <>
            <Count shown={rows.length} total={all.length} noun="player" />
            <DataTable
              columns={columns}
              rows={rows}
              onRowClick={(p) => setOpenId(p.id === openId ? null : p.id)}
              empty={all.length ? 'No player fits these filters.' : 'No players yet.'}
              caption="Players"
              noun="players"
            />
          </>
        )}
      </section>
      {openId ? <PlayerDetail id={openId} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
}
