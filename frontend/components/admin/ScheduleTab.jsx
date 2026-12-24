'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { day, fmtTime } from '@/lib/format';
import { fmtDayLong, fromInputValue, karachiToday, toInputValue } from '@/lib/eventInfo';
import Icon from '../DashIcon';
import { LoaderInline } from '../Loader';
import {
  Badge, Count, ExportButtons, FilterBar, Loading, MATCH_STATUS, PanelHead, SearchBox, SelectFilter, UNREACHABLE,
  jsonBody, matches as search, useAdmin,
} from './AdminUi';

const STATUS_OPTIONS = [
  { value: 'all', label: 'Any status' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'live', label: 'Live' },
  { value: 'finished', label: 'Finished' },
  { value: 'cancelled', label: 'Cancelled' },
];

const WHEN_OPTIONS = [
  { value: 'all', label: 'Every day' },
  { value: 'today', label: 'Today' },
  { value: 'upcoming', label: 'Today and later' },
  { value: 'past', label: 'Before today' },
];

const EXPORT_COLUMNS = [
  { key: 'day', label: 'Day', value: (m) => (m.startsAt ? fmtDayLong(m.startsAt) : 'To be announced') },
  { key: 'time', label: 'Time', value: (m) => (m.startsAt ? fmtTime(m.startsAt) : '') },
  { key: 'eventName', label: 'Tournament' },
  { key: 'categoryLabel', label: 'Category' },
  { key: 'round', label: 'Round' },
  { key: 'court', label: 'Court' },
  { key: 'teamA', label: 'Pair A', value: (m) => m.teamA.name },
  { key: 'teamB', label: 'Pair B', value: (m) => m.teamB.name },
  { key: 'status', label: 'Status', value: (m) => MATCH_STATUS[m.status]?.label || m.status },
  { key: 'score', label: 'Score' },
  { key: 'winner', label: 'Winner', value: (m) => (m.winnerTeamId === m.teamA.id ? m.teamA.name : m.winnerTeamId === m.teamB.id ? m.teamB.name : '') },
];

function MatchForm({ match, events, teams, defaults, onSaved, onClose }) {
  const { api, setFlash } = useAdmin();
  const editing = Boolean(match);
  const [form, setForm] = useState(() => (editing ? {
    event: match.eventSlug, category: match.category, teamA: String(match.teamA.id), teamB: String(match.teamB.id),
    startsAt: toInputValue(match.startsAt), court: match.court, round: match.round, note: match.note,
  } : {
    event: defaults.event || '', category: defaults.category || '', teamA: '', teamB: '',
    startsAt: defaults.startsAt || '', court: '', round: '', note: '',
  }));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const event = events.find((e) => e.slug === form.event);
  const pool = teams.filter((t) => t.eventSlug === form.event && t.category === form.category);
  const set = (name) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'event' ? { category: '', teamA: '', teamB: '' } : {}),
      ...(name === 'category' ? { teamA: '', teamB: '' } : {}),
    }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (!form.event) next.event = 'Choose the tournament';
    if (!form.category) next.category = 'Choose the category';
    if (!form.teamA) next.teamA = 'Choose the first pair';
    if (!form.teamB) next.teamB = 'Choose the second pair';
    if (form.teamA && form.teamA === form.teamB) next.teamB = 'Choose two different pairs';
    if (!form.startsAt) next.startsAt = 'Choose the date and time';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setError('');
    try {
      const body = {
        teamA: Number(form.teamA), teamB: Number(form.teamB), startsAt: fromInputValue(form.startsAt),
        court: form.court.trim(), round: form.round.trim(), note: form.note.trim(),
      };
      const { response, data } = editing
        ? await api(`/api/admin/matches/${match.id}`, jsonBody('PATCH', body))
        : await api('/api/admin/matches', jsonBody('POST', { ...body, event: form.event, category: form.category }));
      if (!response) return;
      if (!response.ok) {
        if (data.fields) setErrors(data.fields);
        setError(data.error || 'Could not save the match.');
        return;
      }
      setFlash(editing
        ? `Match updated.${data.told ? ` ${data.told} players were told.` : ''}`
        : `Match added. The four players got a notification.`);
      onSaved(data.match, !editing);
    } catch {
      setError(UNREACHABLE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="glass dash-panel adm-form adm-match-form" onSubmit={submit} noValidate>
      <PanelHead kicker={editing ? 'Edit match' : 'New match'} title={editing ? `${match.teamA.name} vs ${match.teamB.name}` : 'Schedule a match'}>
        <button type="button" className="dash-icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </PanelHead>
      <div className="adm-grid">
        <div className={`adm-field${errors.event ? ' has-error' : ''}`}>
          <label htmlFor="m-event">Tournament</label>
          <select id="m-event" value={form.event} onChange={set('event')} disabled={editing}>
            <option value="">Choose…</option>
            {events.filter((e) => e.status !== 'cancelled').map((e) => <option key={e.slug} value={e.slug}>{e.name}</option>)}
          </select>
          {errors.event ? <p className="err">{errors.event}</p> : null}
        </div>
        <div className={`adm-field${errors.category ? ' has-error' : ''}`}>
          <label htmlFor="m-cat">Category</label>
          <select id="m-cat" value={form.category} onChange={set('category')} disabled={editing || !event}>
            <option value="">Choose…</option>
            {(event?.categories || []).map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          {errors.category ? <p className="err">{errors.category}</p> : null}
        </div>
        {['teamA', 'teamB'].map((side, i) => (
          <div key={side} className={`adm-field${errors[side] ? ' has-error' : ''}`}>
            <label htmlFor={`m-${side}`}>{i === 0 ? 'Pair A' : 'Pair B'}</label>
            <select id={`m-${side}`} value={form[side]} onChange={set(side)} disabled={!form.category}>
              <option value="">{form.category && !pool.length ? 'No approved pairs yet' : 'Choose…'}</option>
              {pool.map((t) => <option key={t.id} value={t.id} disabled={String(t.id) === form[side === 'teamA' ? 'teamB' : 'teamA']}>{t.name}</option>)}
            </select>
            {errors[side] ? <p className="err">{errors[side]}</p> : null}
          </div>
        ))}
        <div className={`adm-field${errors.startsAt ? ' has-error' : ''}`}>
          <label htmlFor="m-when">Date and time <small>(Karachi)</small></label>
          <input id="m-when" type="datetime-local" value={form.startsAt} onChange={set('startsAt')} />
          {errors.startsAt ? <p className="err">{errors.startsAt}</p> : <p className="dash-hint">A pair can&apos;t play two matches within an hour, nor a court host two.</p>}
        </div>
        <div className="adm-field">
          <label htmlFor="m-court">Court</label>
          <input id="m-court" value={form.court} onChange={set('court')} maxLength={40} placeholder="1" />
        </div>
        <div className="adm-field">
          <label htmlFor="m-round">Round</label>
          <input id="m-round" value={form.round} onChange={set('round')} maxLength={60} placeholder="Group A · Quarter final · Final" list="m-rounds" />
          <datalist id="m-rounds">
            {['Group stage', 'Round of 16', 'Quarter final', 'Semi final', 'Final', 'Third place'].map((r) => <option key={r} value={r} />)}
          </datalist>
        </div>
        <div className="adm-field">
          <label htmlFor="m-note">Note</label>
          <input id="m-note" value={form.note} onChange={set('note')} maxLength={300} placeholder="Optional" />
        </div>
      </div>
      {error ? <p className="err" role="alert">{error}</p> : null}
      <div className="adm-form-foot">
        <button type="submit" className="btn on" disabled={busy}>
          {busy ? <LoaderInline label="Saving" /> : editing ? 'Save and tell players' : 'Add match and tell players'}
        </button>
        <button type="button" className="btn o" onClick={onClose} disabled={busy}>Close</button>
      </div>
    </form>
  );
}

function ResultForm({ match, onSaved, onClose }) {
  const { api, setFlash } = useAdmin();
  const [sets, setSets] = useState(() => (match.sets?.length ? match.sets.map(([a, b]) => [String(a), String(b)]) : [['', ''], ['', ''], ['', '']]));
  const [walkover, setWalkover] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const setScore = (i, side) => (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 2);
    setSets((prev) => prev.map((pair, k) => (k === i ? (side === 0 ? [value, pair[1]] : [pair[0], value]) : pair)));
  };

  async function send(body, label) {
    setBusy(label);
    setError('');
    try {
      const { response, data } = await api(`/api/admin/matches/${match.id}`, jsonBody('PATCH', body));
      if (!response) return;
      if (!response.ok) {
        setError(data.error || 'Could not save the result.');
        return;
      }
      setFlash(body.status === 'live' ? 'Match marked live.' : 'Result saved. Both pairs got a notification and the leaderboard is updated.');
      onSaved(data.match);
    } catch {
      setError(UNREACHABLE);
    } finally {
      setBusy('');
    }
  }

  function submit(e) {
    e.preventDefault();
    if (walkover) {
      send({ status: 'finished', winner: Number(walkover), sets: [] }, 'save');
      return;
    }
    const played = sets.filter(([a, b]) => a !== '' || b !== '');
    if (!played.length) {
      setError('Enter the score of at least one set, or choose a walkover winner.');
      return;
    }
    if (played.some(([a, b]) => a === '' || b === '')) {
      setError('Fill in both scores for each set you enter.');
      return;
    }
    const numbers = played.map(([a, b]) => [Number(a), Number(b)]);
    const won = numbers.reduce((acc, [a, b]) => acc + (a > b ? 1 : b > a ? -1 : 0), 0);
    if (won === 0) {
      setError('The sets are level. Add the deciding set, or choose a walkover winner.');
      return;
    }
    send({ status: 'finished', sets: numbers }, 'save');
  }

  return (
    <form className="adm-result" onSubmit={submit} noValidate>
      <div className="adm-result-grid" role="group" aria-label="Set scores">
        <span />
        <b title={match.teamA.name}>{match.teamA.name}</b>
        <b title={match.teamB.name}>{match.teamB.name}</b>
        {sets.map((pair, i) => (
          <div className="adm-result-row" key={i}>
            <span>Set {i + 1}</span>
            <input aria-label={`Set ${i + 1}, ${match.teamA.name}`} inputMode="numeric" value={pair[0]} onChange={setScore(i, 0)} disabled={!!walkover} />
            <input aria-label={`Set ${i + 1}, ${match.teamB.name}`} inputMode="numeric" value={pair[1]} onChange={setScore(i, 1)} disabled={!!walkover} />
          </div>
        ))}
      </div>
      <div className="adm-result-tools">
        {sets.length < 5 ? <button type="button" className="dash-link-btn" onClick={() => setSets((prev) => [...prev, ['', '']])}>+ Add set</button> : null}
        <label className="adm-select">
          <span>Walkover</span>
          <select value={walkover} onChange={(e) => setWalkover(e.target.value)}>
            <option value="">No, use the score</option>
            <option value={match.teamA.id}>{match.teamA.name} wins</option>
            <option value={match.teamB.id}>{match.teamB.name} wins</option>
          </select>
        </label>
      </div>
      {error ? <p className="err" role="alert">{error}</p> : null}
      <div className="dash-invite-actions">
        <button type="submit" className="btn on" disabled={!!busy}>{busy === 'save' ? <LoaderInline label="Saving" /> : 'Save result'}</button>
        {match.status === 'scheduled' ? (
          <button type="button" className="btn o" disabled={!!busy} onClick={() => send({ status: 'live' }, 'live')}>
            {busy === 'live' ? <LoaderInline label="Saving" /> : 'Mark live'}
          </button>
        ) : null}
        <button type="button" className="btn o" disabled={!!busy} onClick={onClose}>Close</button>
      </div>
    </form>
  );
}

function MatchItem({ match, open, onOpen, onEdit, onChanged }) {
  const { api, setFlash, setError } = useAdmin();
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState('');
  const winner = match.winnerTeamId;

  async function act(kind) {
    setBusy(kind);
    try {
      const { response, data } = kind === 'delete'
        ? await api(`/api/admin/matches/${match.id}`, { method: 'DELETE' })
        : await api(`/api/admin/matches/${match.id}`, jsonBody('PATCH', { status: 'cancelled' }));
      if (!response) return;
      if (!response.ok) {
        setError(data.error || 'Could not change the match.');
        return;
      }
      setFlash(kind === 'delete' ? 'Match deleted.' : 'Match cancelled. The players were told.');
      onChanged(kind === 'delete' ? null : data.match, match.id);
    } catch {
      setError(UNREACHABLE);
    } finally {
      setBusy('');
      setConfirm('');
    }
  }

  return (
    <li className={`adm-match ${match.status}`} id={`match-${match.id}`}>
      <div className="adm-match-main">
        <span className="adm-match-time">
          <b>{match.startsAt ? fmtTime(match.startsAt) : 'TBA'}</b>
          {match.court ? <small>Court {match.court}</small> : null}
        </span>
        <div className="adm-match-teams">
          <span className={winner === match.teamA.id ? 'won' : ''}>{match.teamA.name}</span>
          <i>vs</i>
          <span className={winner === match.teamB.id ? 'won' : ''}>{match.teamB.name}</span>
          <small>{[match.eventName, match.categoryLabel, match.round].filter(Boolean).join(' · ')}</small>
        </div>
        <div className="adm-match-side">
          {match.score ? <b className="sch-score">{match.score}</b> : null}
          <Badge status={match.status} map={MATCH_STATUS} />
        </div>
      </div>
      {open ? <ResultForm match={match} onSaved={(m) => { onChanged(m, match.id); onOpen(null); }} onClose={() => onOpen(null)} /> : null}
      {confirm ? (
        <div className="dash-confirm">
          <p>{confirm === 'delete' ? 'Delete this match? It disappears from the schedule.' : 'Cancel this match? Both pairs are told.'}</p>
          <div className="dash-invite-actions">
            <button type="button" className="btn warn" disabled={!!busy} onClick={() => act(confirm)}>
              {busy ? <LoaderInline label="Saving" /> : confirm === 'delete' ? 'Yes, delete' : 'Yes, cancel match'}
            </button>
            <button type="button" className="btn o" onClick={() => setConfirm('')}>Keep it</button>
          </div>
        </div>
      ) : !open ? (
        <div className="adm-match-actions">
          {match.status !== 'cancelled' ? (
            <button type="button" className="dash-link-btn" onClick={() => onOpen(match.id)}>{match.status === 'finished' ? 'Edit result' : 'Enter result'}</button>
          ) : null}
          {match.status !== 'finished' && match.status !== 'cancelled' ? (
            <button type="button" className="dash-link-btn" onClick={() => onEdit(match)}>Edit time, court or pairs</button>
          ) : null}
          {match.status === 'scheduled' || match.status === 'live' ? (
            <button type="button" className="dash-link-btn" onClick={() => setConfirm('cancel')}>Cancel</button>
          ) : null}
          <button type="button" className="dash-link-btn is-quiet" onClick={() => setConfirm('delete')}>Delete</button>
        </div>
      ) : null}
    </li>
  );
}

export default function ScheduleTab({ initial = {} }) {
  const { api, events } = useAdmin();
  const [data, setData] = useState(null); // { matches, teams }
  const [eventSlug, setEventSlug] = useState(initial.event || 'all');
  const [category, setCategory] = useState('all');
  const [when, setWhen] = useState('all');
  const [dayFilter, setDayFilter] = useState('all');
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(null); // null | 'new' | match
  const [resultFor, setResultFor] = useState(null);

  const load = useCallback(async () => {
    const { response, data: body } = await api('/api/admin/matches');
    if (response?.ok) setData({ matches: body.matches || [], teams: body.teams || [] });
    else if (response) setData((prev) => prev || { matches: [], teams: [] });
  }, [api]);

  useEffect(() => { load().catch(() => setData((prev) => prev || { matches: [], teams: [] })); }, [load]);

  useEffect(() => {
    if (!initial.focus || !data) return;
    const node = document.getElementById(initial.focus);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      node.classList.add('is-focus');
      setTimeout(() => node.classList.remove('is-focus'), 2600);
    }
  }, [initial.focus, data]);

  const list = events || [];
  const event = list.find((e) => e.slug === eventSlug);
  const all = data?.matches || [];
  const today = karachiToday();
  const days = useMemo(() => [...new Set((data?.matches || []).filter((m) => m.startsAt).map((m) => day(m.startsAt)))].sort(), [data]);

  const rows = all.filter((m) => {
    if (eventSlug !== 'all' && m.eventSlug !== eventSlug) return false;
    if (category !== 'all' && m.category !== category) return false;
    if (status !== 'all' && m.status !== status) return false;
    const d = m.startsAt ? day(m.startsAt) : '';
    if (dayFilter !== 'all' && d !== dayFilter) return false;
    if (when === 'today' && d !== today) return false;
    if (when === 'upcoming' && d && d < today) return false;
    if (when === 'past' && (!d || d >= today)) return false;
    return search(query, [m.teamA.name, m.teamB.name, m.court, m.round, m.eventName, m.categoryLabel, ...m.teamA.players.map((p) => p.name), ...m.teamB.players.map((p) => p.name)]);
  });

  const grouped = [];
  for (const match of rows) {
    const key = match.startsAt ? day(match.startsAt) : 'tba';
    const last = grouped[grouped.length - 1];
    if (last && last.key === key) last.items.push(match);
    else grouped.push({ key, items: [match] });
  }

  const replace = (match, id) => setData((prev) => ({
    ...prev,
    matches: match ? prev.matches.map((m) => (m.id === id ? match : m)) : prev.matches.filter((m) => m.id !== id),
  }));

  if (form) {
    return (
      <MatchForm
        key={form === 'new' ? 'new' : form.id}
        match={form === 'new' ? null : form}
        events={list}
        teams={data?.teams || []}
        defaults={{ event: eventSlug !== 'all' ? eventSlug : '', category: category !== 'all' ? category : '', startsAt: dayFilter !== 'all' ? `${dayFilter}T19:00` : '' }}
        onClose={() => setForm(null)}
        onSaved={() => { setForm(null); load(); }}
      />
    );
  }

  const filterSummary = [
    { label: 'Tournament', value: event?.name },
    { label: 'Category', value: category !== 'all' ? event?.categories.find((c) => c.key === category)?.label : '' },
    { label: 'Day', value: dayFilter !== 'all' ? fmtDayLong(dayFilter) : WHEN_OPTIONS.find((w) => w.value === when && w.value !== 'all')?.label },
    { label: 'Status', value: status !== 'all' ? MATCH_STATUS[status]?.label : '' },
    { label: 'Search', value: query.trim() },
  ];

  return (
    <section className="glass dash-panel">
      <PanelHead kicker="Matches" title="Schedule">
        <ExportButtons name="schedule" title="Match schedule" filters={filterSummary} columns={EXPORT_COLUMNS} rows={rows} />
        <button type="button" className="btn on" onClick={() => setForm('new')}>+ Add match</button>
      </PanelHead>

      <FilterBar>
        <SearchBox value={query} onChange={setQuery} placeholder="Search pair, player, court or round" />
        <SelectFilter
          label="Tournament"
          value={eventSlug}
          onChange={(value) => { setEventSlug(value); setCategory('all'); }}
          options={[{ value: 'all', label: 'All tournaments' }, ...list.map((e) => ({ value: e.slug, label: e.name }))]}
        />
        <SelectFilter
          label="Category"
          value={category}
          onChange={setCategory}
          options={[{ value: 'all', label: 'All categories' }, ...(event?.categories || []).map((c) => ({ value: c.key, label: c.label }))]}
        />
        <SelectFilter label="When" value={when} onChange={(value) => { setWhen(value); setDayFilter('all'); }} options={WHEN_OPTIONS} />
        <SelectFilter
          label="Day"
          value={dayFilter}
          onChange={(value) => { setDayFilter(value); setWhen('all'); }}
          options={[{ value: 'all', label: 'Any day' }, ...days.map((d) => ({ value: d, label: fmtDayLong(d) }))]}
        />
        <SelectFilter label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
      </FilterBar>

      {!data ? <Loading label="Loading the schedule…" /> : (
        <>
          <Count shown={rows.length} total={all.length} noun="match" plural="matches" />
          {grouped.length === 0 ? (
            <div className="dash-empty-box adm-empty">
              <p>{all.length ? 'No match fits these filters.' : 'No matches yet. Approve pairs, then add matches here: each player gets a notification with the day, time and court.'}</p>
            </div>
          ) : (
            <div className="adm-days">
              {grouped.map((group) => (
                <section key={group.key} className={`adm-day${group.key === today ? ' is-today' : ''}`}>
                  <h4>
                    {group.key === 'tba' ? 'Time to be announced' : fmtDayLong(group.key)}
                    {group.key === today ? <em>Today</em> : null}
                    <span>{group.items.length} {group.items.length === 1 ? 'match' : 'matches'}</span>
                  </h4>
                  <ol>
                    {group.items.map((match) => (
                      <MatchItem
                        key={match.id}
                        match={match}
                        open={resultFor === match.id}
                        onOpen={setResultFor}
                        onEdit={setForm}
                        onChanged={replace}
                      />
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
