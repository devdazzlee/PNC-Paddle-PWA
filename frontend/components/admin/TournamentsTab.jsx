'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PHASE_LABEL, fmtRange, fromInputValue, money, toInputValue, fmtDate } from '@/lib/eventInfo';
import Icon from '../DashIcon';
import { LoaderInline } from '../Loader';
import {
  ExportButtons, FilterBar, Loading, PanelHead, SearchBox, SelectFilter, UNREACHABLE, jsonBody, matches, useAdmin, Count,
} from './AdminUi';

const PHASE_TONE = { open: 'open', live: 'on', cancelled: 'no', draft: '' };

const EMPTY_CATEGORY = () => ({ key: '', label: '', fee: '', maxTeams: '' });

function defaultsForNew() {
  // Next Friday 7 PM Karachi time, for three days, closing the day before.
  const now = new Date(Date.now() + 5 * 3600_000);
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  day.setUTCDate(day.getUTCDate() + ((5 - day.getUTCDay() + 7) % 7 || 7) + 7);
  const iso = (d, h, m = 0) => `${d.toISOString().slice(0, 10)}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  const end = new Date(day); end.setUTCDate(end.getUTCDate() + 2);
  const close = new Date(day); close.setUTCDate(close.getUTCDate() - 1);
  return {
    name: '', slug: '', summary: '', description: '', rules: '', venue: '', city: 'Karachi',
    start: iso(day, 19), end: iso(end, 23, 30), deadline: iso(close, 23, 59),
    fee: '', prize: '', maxTeams: '', registration: 'auto',
    categories: [{ key: '', label: 'Beginner', fee: '', maxTeams: '' }, { key: '', label: 'Intermediate / Pro', fee: '', maxTeams: '' }],
    payment: { bank: '', title: '', account: '', note: '' },
  };
}

function formFromEvent(event) {
  return {
    name: event.name, slug: event.slug, summary: event.summary, description: event.description, rules: event.rules,
    venue: event.venue, city: event.city || 'Karachi',
    start: toInputValue(event.start), end: toInputValue(event.end), deadline: toInputValue(event.deadline),
    fee: String(event.fee ?? ''), prize: event.prize === null ? '' : String(event.prize), maxTeams: event.maxTeams ? String(event.maxTeams) : '',
    registration: event.registration || 'auto',
    categories: event.categories.map((c) => ({
      key: c.key,
      label: c.label,
      // A category that uses the tournament's fee shows blank, so changing the main fee changes it too.
      fee: c.fee === event.fee ? '' : String(c.fee),
      maxTeams: c.maxTeams ? String(c.maxTeams) : '',
      teams: c.teams,
    })),
    payment: { bank: '', title: '', account: '', note: '', ...(event.payment || {}) },
  };
}

const slugify = (text) => text.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 60);

function Field({ id, label, error, hint, children, wide }) {
  return (
    <div className={`adm-field${wide ? ' is-wide' : ''}${error ? ' has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? <p className="err">{error}</p> : hint ? <p className="dash-hint">{hint}</p> : null}
    </div>
  );
}

/** Create or edit a tournament: details, dates, fees, categories, payment account and visibility. */
export function EventForm({ event, onSaved, onClose }) {
  const { api, setFlash } = useAdmin();
  const editing = Boolean(event);
  const [form, setForm] = useState(() => (editing ? formFromEvent(event) : defaultsForNew()));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [slugTouched, setSlugTouched] = useState(editing);
  const [confirm, setConfirm] = useState(''); // 'cancel' | 'delete'

  const set = (name) => (e) => {
    const value = e.target.value;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'name' && !slugTouched) next.slug = slugify(value);
      return next;
    });
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };
  const setPay = (name) => (e) => setForm((prev) => ({ ...prev, payment: { ...prev.payment, [name]: e.target.value } }));
  const setCat = (index, name) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, categories: prev.categories.map((c, i) => (i === index ? { ...c, [name]: value } : c)) }));
    setErrors((prev) => ({ ...prev, categories: '' }));
  };
  const moveCat = (index, by) => setForm((prev) => {
    const list = [...prev.categories];
    const to = index + by;
    if (to < 0 || to >= list.length) return prev;
    [list[index], list[to]] = [list[to], list[index]];
    return { ...prev, categories: list };
  });

  function payload(status) {
    const num = (value) => (String(value).trim() === '' ? '' : Number(value));
    return {
      name: form.name.trim(),
      ...(editing ? {} : { slug: form.slug.trim() }),
      summary: form.summary.trim(),
      description: form.description.trim(),
      rules: form.rules.trim(),
      venue: form.venue.trim(),
      city: form.city.trim() || 'Karachi',
      start: fromInputValue(form.start),
      end: fromInputValue(form.end),
      deadline: fromInputValue(form.deadline),
      fee: num(form.fee),
      prize: num(form.prize),
      maxTeams: num(form.maxTeams),
      registration: form.registration,
      categories: form.categories
        .filter((c) => c.label.trim())
        .map((c) => ({ ...(c.key ? { key: c.key } : {}), label: c.label.trim(), fee: num(c.fee), maxTeams: num(c.maxTeams) })),
      payment: form.payment,
      status,
    };
  }

  function check() {
    const next = {};
    if (form.name.trim().length < 3) next.name = 'Enter the tournament name';
    if (form.summary.trim().length < 10) next.summary = 'Write a one-line summary (10 characters or more)';
    if (form.venue.trim().length < 2) next.venue = 'Enter the venue';
    if (!form.start) next.start = 'Choose when it starts';
    if (!form.end) next.end = 'Choose when it ends';
    if (!form.deadline) next.deadline = 'Choose when registration closes';
    if (form.start && form.end && form.end < form.start) next.end = 'The end must be after the start';
    if (form.start && form.deadline && form.deadline > form.start) next.deadline = 'Registration must close before the start';
    if (String(form.fee).trim() === '' || Number(form.fee) < 0) next.fee = 'Enter the entry fee per player (0 for free)';
    if (!form.categories.some((c) => c.label.trim())) next.categories = 'Add at least one category';
    setErrors(next);
    return !Object.keys(next).length;
  }

  async function save(status) {
    if (status !== 'cancelled' && !check()) {
      setError('Check the highlighted fields.');
      return;
    }
    setBusy(status);
    setError('');
    try {
      const url = editing ? `/api/admin/events/${event.slug}` : '/api/admin/events';
      const { response, data } = await api(url, jsonBody(editing ? 'PATCH' : 'POST', status === 'cancelled' ? { status } : payload(status)));
      if (!response) return;
      if (!response.ok) {
        if (data.fields) setErrors(data.fields);
        setError(data.error || 'Could not save the tournament.');
        return;
      }
      const told = data.told ? ` ${data.told} ${data.told === 1 ? 'player was' : 'players were'} told.` : '';
      setFlash(status === 'cancelled'
        ? `${data.event.name} is cancelled.${told}`
        : status === 'published'
          ? `${data.event.name} is live on the website.${editing ? told : ' Every player got a notification.'}`
          : `${data.event.name} saved as a draft. Only you can see it.`);
      onSaved(data.event);
    } catch {
      setError(UNREACHABLE);
    } finally {
      setBusy('');
      setConfirm('');
    }
  }

  async function remove() {
    setBusy('delete');
    setError('');
    try {
      const { response, data } = await api(`/api/admin/events/${event.slug}`, { method: 'DELETE' });
      if (!response) return;
      if (!response.ok) {
        setError(data.error || 'Could not delete the tournament.');
        return;
      }
      setFlash(`${event.name} was deleted.`);
      onSaved(null);
    } catch {
      setError(UNREACHABLE);
    } finally {
      setBusy('');
      setConfirm('');
    }
  }

  const live = editing && event.status === 'published';
  const cancelled = editing && event.status === 'cancelled';

  return (
    <form className="glass dash-panel adm-form" onSubmit={(e) => {
        // Enter in a field saves without announcing: a draft stays a draft, a live tournament saves its changes.
        e.preventDefault();
        if (busy || cancelled) return;
        save(live ? 'published' : 'draft');
      }} noValidate>
      <PanelHead kicker={editing ? 'Edit tournament' : 'New tournament'} title={editing ? event.name : 'Create a tournament'}>
        <button type="button" className="dash-icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
      </PanelHead>

      {editing ? (
        <p className="dash-hint">
          {live ? 'This tournament is on the website. Players with an entry are told when you change the dates, venue, deadline or fee.' : null}
          {event.status === 'draft' ? 'This is a draft: only you can see it. Publish it to put it on the website and tell every player.' : null}
          {cancelled ? 'This tournament is cancelled.' : null}
        </p>
      ) : null}

      <fieldset className="adm-fieldset">
        <legend>Details</legend>
        <div className="adm-grid">
          <Field id="ev-name" label="Name" error={errors.name} wide>
            <input id="ev-name" value={form.name} onChange={set('name')} placeholder="e.g. PNC Padel Summer Cup" maxLength={100} />
          </Field>
          <Field id="ev-slug" label="Web address" error={errors.slug} hint={editing ? 'The web address stays the same after it is created.' : `pnc.acestudiosus.com/events/${form.slug || '…'}`} wide>
            <input
              id="ev-slug"
              value={form.slug}
              readOnly={editing}
              onChange={(e) => { setSlugTouched(true); setForm((prev) => ({ ...prev, slug: slugify(e.target.value) })); }}
              placeholder="summer-cup-2027"
            />
          </Field>
          <Field id="ev-summary" label="One-line summary" error={errors.summary} hint="Shown on the tournament card." wide>
            <input id="ev-summary" value={form.summary} onChange={set('summary')} maxLength={240} placeholder="A three-night doubles tournament for every level." />
          </Field>
          <Field id="ev-desc" label="Description" error={errors.description} wide>
            <textarea id="ev-desc" rows={4} value={form.description} onChange={set('description')} maxLength={4000} placeholder="Format, what players get, timings…" />
          </Field>
          <Field id="ev-rules" label="Rules" error={errors.rules} wide>
            <textarea id="ev-rules" rows={3} value={form.rules} onChange={set('rules')} maxLength={4000} placeholder="Scoring, arrival time, dress code…" />
          </Field>
          <Field id="ev-venue" label="Venue" error={errors.venue}>
            <input id="ev-venue" value={form.venue} onChange={set('venue')} maxLength={120} placeholder="Maidan KMC" />
          </Field>
          <Field id="ev-city" label="City" error={errors.city}>
            <input id="ev-city" value={form.city} onChange={set('city')} maxLength={60} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="adm-fieldset">
        <legend>Dates <small>Karachi time</small></legend>
        <div className="adm-grid is-3">
          <Field id="ev-start" label="Starts" error={errors.start}>
            <input id="ev-start" type="datetime-local" value={form.start} onChange={set('start')} />
          </Field>
          <Field id="ev-end" label="Ends" error={errors.end}>
            <input id="ev-end" type="datetime-local" value={form.end} onChange={set('end')} />
          </Field>
          <Field id="ev-deadline" label="Registration closes" error={errors.deadline}>
            <input id="ev-deadline" type="datetime-local" value={form.deadline} onChange={set('deadline')} />
          </Field>
        </div>
        <div className="adm-radio-row" role="radiogroup" aria-label="Registration">
          {[
            ['auto', 'Open until the closing date', 'Players can enter until registration closes.'],
            ['closed', 'Closed now', 'Stop new entries early. Existing pairs keep their place.'],
          ].map(([value, label, hint]) => (
            <label key={value} className={`adm-radio${form.registration === value ? ' is-on' : ''}`}>
              <input type="radio" name="registration" value={value} checked={form.registration === value} onChange={set('registration')} />
              <b>{label}</b>
              <small>{hint}</small>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="adm-fieldset">
        <legend>Fees and size</legend>
        <div className="adm-grid is-3">
          <Field id="ev-fee" label="Entry fee per player (PKR)" error={errors.fee} hint="A pair pays this × 2.">
            <input id="ev-fee" type="number" min="0" step="50" inputMode="numeric" value={form.fee} onChange={set('fee')} placeholder="2500" />
          </Field>
          <Field id="ev-prize" label="Prize money (PKR)" error={errors.prize} hint="Leave blank: to be announced.">
            <input id="ev-prize" type="number" min="0" step="500" inputMode="numeric" value={form.prize} onChange={set('prize')} />
          </Field>
          <Field id="ev-max" label="Most pairs in total" error={errors.maxTeams} hint="Leave blank for no limit.">
            <input id="ev-max" type="number" min="1" inputMode="numeric" value={form.maxTeams} onChange={set('maxTeams')} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="adm-fieldset">
        <legend>Categories</legend>
        <p className="dash-hint">Players pick one when they enter. Leave a fee blank to use the main fee. Renaming keeps the pairs already in it.</p>
        <div className="adm-cats">
          <div className="adm-cat adm-cat-head" aria-hidden="true">
            <span>Name</span><span>Fee per player</span><span>Most pairs</span><span />
          </div>
          {form.categories.map((category, index) => (
            <div className="adm-cat" key={category.key || `new-${index}`}>
              <input aria-label={`Category ${index + 1} name`} value={category.label} onChange={setCat(index, 'label')} maxLength={40} placeholder="e.g. Beginner" />
              <input aria-label={`Category ${index + 1} fee`} type="number" min="0" step="50" inputMode="numeric" value={category.fee} onChange={setCat(index, 'fee')} placeholder={form.fee ? `${form.fee} (main fee)` : 'Main fee'} />
              <input aria-label={`Category ${index + 1} most pairs`} type="number" min="1" inputMode="numeric" value={category.maxTeams} onChange={setCat(index, 'maxTeams')} placeholder="No limit" />
              <span className="adm-cat-tools">
                {category.teams ? <small title="Approved pairs in this category">{category.teams} in</small> : null}
                <button type="button" className="dash-icon-btn" onClick={() => moveCat(index, -1)} disabled={index === 0} aria-label={`Move ${category.label || 'category'} up`}>↑</button>
                <button
                  type="button"
                  className="dash-icon-btn"
                  onClick={() => setForm((prev) => ({ ...prev, categories: prev.categories.filter((_, i) => i !== index) }))}
                  disabled={form.categories.length === 1}
                  aria-label={`Remove ${category.label || 'category'}`}
                >
                  <Icon name="trash" />
                </button>
              </span>
            </div>
          ))}
          {errors.categories ? <p className="err">{errors.categories}</p> : null}
          {form.categories.length < 12 ? (
            <button type="button" className="btn o adm-add" onClick={() => setForm((prev) => ({ ...prev, categories: [...prev.categories, EMPTY_CATEGORY()] }))}>
              + Add category
            </button>
          ) : null}
        </div>
      </fieldset>

      <fieldset className="adm-fieldset">
        <legend>Where players pay</legend>
        <p className="dash-hint">Shown on the payment step. Leave blank to use the club&apos;s default account.</p>
        <div className="adm-grid">
          <Field id="ev-bank" label="Bank or wallet"><input id="ev-bank" value={form.payment.bank} onChange={setPay('bank')} maxLength={80} placeholder="Meezan Bank / JazzCash" /></Field>
          <Field id="ev-title" label="Account title"><input id="ev-title" value={form.payment.title} onChange={setPay('title')} maxLength={80} placeholder="PNC Padel" /></Field>
          <Field id="ev-account" label="Account number / IBAN"><input id="ev-account" value={form.payment.account} onChange={setPay('account')} maxLength={80} /></Field>
          <Field id="ev-note" label="Note for players"><input id="ev-note" value={form.payment.note} onChange={setPay('note')} maxLength={300} placeholder="Write your phone number in the reference." /></Field>
        </div>
      </fieldset>

      {error ? <p className="err" role="alert">{error}</p> : null}

      <div className="adm-form-foot">
        {!editing || event.status === 'draft' ? (
          <>
            <button type="button" className="btn on" disabled={!!busy} onClick={() => save('published')}>
              {busy === 'published' ? <LoaderInline label="Publishing" /> : 'Publish and tell players'}
            </button>
            <button type="button" className="btn o" disabled={!!busy} onClick={() => save('draft')}>
              {busy === 'draft' ? <LoaderInline label="Saving" /> : 'Save as draft'}
            </button>
          </>
        ) : (
          <button type="button" className="btn on" disabled={!!busy || cancelled} onClick={() => save('published')}>
            {busy === 'published' ? <LoaderInline label="Saving" /> : 'Save changes'}
          </button>
        )}
        <button type="button" className="btn o" disabled={!!busy} onClick={onClose}>Close</button>
      </div>

      {editing ? (
        <div className="adm-danger">
          <p className="rk">Danger zone</p>
          {confirm === 'cancel' ? (
            <div className="dash-confirm">
              <p>Cancel {event.name}? It stays on the website as cancelled, entries stop, and every player with an entry is told.</p>
              <div className="dash-invite-actions">
                <button type="button" className="btn warn" disabled={!!busy} onClick={() => save('cancelled')}>
                  {busy === 'cancelled' ? <LoaderInline label="Cancelling" /> : 'Yes, cancel tournament'}
                </button>
                <button type="button" className="btn o" onClick={() => setConfirm('')}>Keep it</button>
              </div>
            </div>
          ) : confirm === 'delete' ? (
            <div className="dash-confirm">
              <p>Delete {event.name} for good? This only works while nobody has entered it.</p>
              <div className="dash-invite-actions">
                <button type="button" className="btn warn" disabled={!!busy} onClick={remove}>
                  {busy === 'delete' ? <LoaderInline label="Deleting" /> : 'Yes, delete'}
                </button>
                <button type="button" className="btn o" onClick={() => setConfirm('')}>Keep it</button>
              </div>
            </div>
          ) : (
            <div className="dash-invite-actions">
              {!cancelled && event.status !== 'draft' ? <button type="button" className="btn o" onClick={() => setConfirm('cancel')}>Cancel tournament</button> : null}
              <button type="button" className="btn o" onClick={() => setConfirm('delete')}>Delete</button>
            </div>
          )}
        </div>
      ) : null}
    </form>
  );
}

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'draft', label: 'Drafts' },
  { value: 'open', label: 'Registration open' },
  { value: 'closed', label: 'Registration closed' },
  { value: 'live', label: 'Happening now' },
  { value: 'finished', label: 'Finished' },
  { value: 'cancelled', label: 'Cancelled' },
];

const EXPORT_COLUMNS = [
  { key: 'name', label: 'Tournament' },
  { key: 'phase', label: 'Status', value: (e) => PHASE_LABEL[e.phase] || e.phase },
  { key: 'start', label: 'Starts', type: 'datetime' },
  { key: 'end', label: 'Ends', type: 'datetime' },
  { key: 'deadline', label: 'Registration closes', type: 'datetime' },
  { key: 'venue', label: 'Venue' },
  { key: 'categories', label: 'Categories', value: (e) => e.categories.map((c) => `${c.label} (PKR ${c.fee})`).join(', ') },
  { key: 'approved', label: 'Approved pairs', type: 'number', value: (e) => e.stats.approved },
  { key: 'toReview', label: 'To review', type: 'number', value: (e) => e.stats.toReview },
  { key: 'invites', label: 'Open invites', type: 'number', value: (e) => e.stats.invites },
  { key: 'received', label: 'Received', type: 'money', value: (e) => e.stats.received },
  { key: 'matches', label: 'Matches', type: 'number', value: (e) => e.stats.matches },
];

export default function TournamentsTab({ onOpen, focusSlug }) {
  // The list lives in AdminClient (other tabs filter by tournament too); saving reloads it there.
  const { events, loadEvents } = useAdmin();
  const [editing, setEditing] = useState(null); // null | 'new' | event
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const load = () => loadEvents().catch(() => {});

  useEffect(() => { loadEvents().catch(() => {}); }, [loadEvents]);

  useEffect(() => {
    if (!focusSlug || !events) return;
    const node = document.getElementById(`event-${focusSlug}`);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      node.classList.add('is-focus');
      setTimeout(() => node.classList.remove('is-focus'), 2600);
    }
  }, [focusSlug, events]);

  if (editing) {
    return (
      <EventForm
        key={editing === 'new' ? 'new' : editing.slug}
        event={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load(); }}
      />
    );
  }

  const rows = (events || []).filter((e) => (status === 'all' || e.phase === status)
    && matches(query, [e.name, e.venue, e.slug, ...e.categories.map((c) => c.label)]));

  return (
    <section className="glass dash-panel">
      <PanelHead kicker="Tournaments" title="All tournaments">
        <ExportButtons
          name="tournaments"
          title="Tournaments"
          filters={[{ label: 'Status', value: status === 'all' ? '' : STATUS_FILTERS.find((s) => s.value === status)?.label }, { label: 'Search', value: query.trim() }]}
          columns={EXPORT_COLUMNS}
          rows={rows}
          totals={{ keys: ['approved', 'toReview', 'invites', 'received', 'matches'] }}
        />
        <button type="button" className="btn on" onClick={() => setEditing('new')}>+ New tournament</button>
      </PanelHead>

      <FilterBar>
        <SearchBox value={query} onChange={setQuery} placeholder="Search name, venue or category" />
        <SelectFilter label="Status" value={status} onChange={setStatus} options={STATUS_FILTERS} />
      </FilterBar>

      {events === null ? <Loading label="Loading tournaments…" /> : (
        <>
          <Count shown={rows.length} total={events.length} noun="tournament" />
          {rows.length === 0 ? (
            <div className="dash-empty-box adm-empty">
              <p>{events.length ? 'No tournament matches these filters.' : 'No tournaments yet. Create the first one: it shows on the website and in every player’s dashboard when you publish it.'}</p>
              {!events.length ? <button type="button" className="btn on" onClick={() => setEditing('new')}>Create a tournament</button> : null}
            </div>
          ) : (
            <div className="adm-events">
              {rows.map((event) => (
                <article key={event.slug} id={`event-${event.slug}`} className="adm-event">
                  <div className="adm-event-top">
                    <div>
                      <strong>{event.name}</strong>
                      <span>{fmtRange(event)} · {event.venue || 'Venue to be announced'}</span>
                    </div>
                    <span className={`dash-badge ${PHASE_TONE[event.phase] || ''}`}>{PHASE_LABEL[event.phase] || event.phase}</span>
                  </div>
                  <ul className="adm-event-cats">
                    {event.categories.map((c) => (
                      <li key={c.key}>
                        <b>{c.label}</b>
                        <span>{money(c.fee)} · {c.teams}{c.maxTeams ? `/${c.maxTeams}` : ''} pairs</span>
                      </li>
                    ))}
                  </ul>
                  <dl className="adm-event-stats">
                    <div><dt>Approved</dt><dd>{event.stats.approved}</dd></div>
                    <div className={event.stats.toReview ? 'is-hot' : ''}><dt>To review</dt><dd>{event.stats.toReview}</dd></div>
                    <div><dt>Payment due</dt><dd>{event.stats.awaitingPayment}</dd></div>
                    <div><dt>Invites</dt><dd>{event.stats.invites}</dd></div>
                    <div><dt>Received</dt><dd>{money(event.stats.received)}</dd></div>
                    <div><dt>Matches</dt><dd>{event.stats.played}/{event.stats.matches}</dd></div>
                  </dl>
                  <div className="adm-event-actions">
                    <button type="button" className="btn o" onClick={() => setEditing(event)}><Icon name="edit" /> Edit</button>
                    <button type="button" className="dash-link-btn" onClick={() => onOpen('teams', { event: event.slug })}>Pairs</button>
                    <button type="button" className="dash-link-btn" onClick={() => onOpen('schedule', { event: event.slug })}>Schedule</button>
                    <button type="button" className="dash-link-btn" onClick={() => onOpen('leaderboard', { event: event.slug })}>Leaderboard</button>
                    {event.status !== 'draft' ? (
                      <Link className="dash-link-btn" href={`/events/${event.slug}`} target="_blank" rel="noopener">Website <Icon name="external" /></Link>
                    ) : null}
                    <small className="adm-event-when">Deadline {fmtDate(event.deadline)}</small>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
