'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { timeAgo } from '@/lib/format';
import { fmtDate, fmtDateTime, money } from '@/lib/eventInfo';
import { LoaderInline } from '../Loader';
import {
  Badge, Chips, Count, DataTable, ExportButtons, FilterBar, Loading, PanelHead, RANGES, SearchBox, SelectFilter, TEAM_STATUS,
  UNREACHABLE, inRange, jsonBody, matches as search, rangeLabel, useAdmin,
} from './AdminUi';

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

/** One pair, with its payment screenshot and the approve / reject controls while it waits for review. */
export function TeamCard({ team, onReviewed }) {
  const { api, setFlash, setError } = useAdmin();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState(team.amountDue ? String(team.amountDue) : '');
  const [busy, setBusy] = useState('');
  const toReview = team.status === 'awaiting_approval';

  async function review(decision) {
    setBusy(decision);
    setError('');
    try {
      const body = { decision };
      if (decision === 'rejected' && reason.trim()) body.note = reason.trim();
      if (decision === 'approved' && amount !== '') body.amount = Number(amount);
      const { response, data } = await api(`/api/admin/teams/${team.id}/review`, jsonBody('POST', body));
      if (!response) return;
      if (!response.ok) {
        setError(data.error || 'Could not save the review.');
        return;
      }
      const names = `${team.captain?.name} & ${team.partner?.name}`;
      setFlash(decision === 'approved'
        ? `${names} approved${body.amount !== undefined ? ` with ${money(body.amount)} received` : ''}. Both players have been told.`
        : `Payment rejected. ${team.captain?.name} has been asked to upload it again.`);
      onReviewed(data.team || { ...team, status: decision });
    } catch {
      setError(UNREACHABLE);
    } finally {
      setBusy('');
    }
  }

  return (
    <article className={`glass adm-card${toReview ? ' is-review' : ''}`} id={`team-${team.id}`}>
      <div className="adm-card-top">
        <div>
          <strong>{team.captain?.name} &amp; {team.partner?.name}</strong>
          <span>{team.eventName} · {team.categoryLabel}</span>
        </div>
        <Badge status={team.status} map={TEAM_STATUS} />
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
          {team.amountDue ? (
            <div>
              <dt>Amount due</dt>
              <dd><b>{money(team.amountDue)}</b><span>{money(team.amountDue / 2)} × 2 players</span></dd>
            </div>
          ) : null}
          {team.amountPaid !== null && team.amountPaid !== undefined ? (
            <div>
              <dt>Received</dt>
              <dd><b>{money(team.amountPaid)}</b>{team.reviewedAt ? <span>Approved {fmtDateTime(team.reviewedAt)}</span> : null}</dd>
            </div>
          ) : null}
          {team.paymentSubmittedAt ? (
            <div>
              <dt>Payment sent</dt>
              <dd><b>{timeAgo(team.paymentSubmittedAt)}</b><span>{fmtDateTime(team.paymentSubmittedAt)}</span></dd>
            </div>
          ) : null}
          {team.paymentNote ? (
            <div>
              <dt>Player&apos;s reference</dt>
              <dd><b>{team.paymentNote}</b></dd>
            </div>
          ) : null}
          {team.adminNote ? (
            <div>
              <dt>{team.status === 'rejected' ? 'Rejection reason' : 'Your note'}</dt>
              <dd><b>{team.adminNote}</b></dd>
            </div>
          ) : null}
          <div>
            <dt>Invite sent</dt>
            <dd><b>{fmtDateTime(team.createdAt)}</b></dd>
          </div>
        </dl>
      </div>

      {toReview ? (
        rejecting ? (
          <form className="adm-reject" onSubmit={(e) => { e.preventDefault(); review('rejected'); }}>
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
              <button className="btn warn" type="submit" disabled={!!busy}>
                {busy === 'rejected' ? <LoaderInline label="Rejecting" /> : 'Reject payment'}
              </button>
              <button className="btn o" type="button" disabled={!!busy} onClick={() => setRejecting(false)}>Back</button>
            </div>
          </form>
        ) : (
          <div className="adm-approve">
            <label className="adm-amount" htmlFor={`amount-${team.id}`}>
              <span>Amount received</span>
              <span className="adm-amount-input">
                <i>PKR</i>
                <input
                  id={`amount-${team.id}`}
                  type="number"
                  min="0"
                  step="50"
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </span>
            </label>
            <div className="dash-invite-actions adm-actions">
              <button className="btn on" type="button" disabled={!!busy} onClick={() => review('approved')}>
                {busy === 'approved' ? <LoaderInline label="Approving" /> : 'Approve team'}
              </button>
              <button className="btn o" type="button" disabled={!!busy} onClick={() => setRejecting(true)}>
                Reject payment
              </button>
            </div>
          </div>
        )
      ) : null}
    </article>
  );
}

const TEAM_COLUMNS = [
  { key: 'eventName', label: 'Tournament' },
  { key: 'categoryLabel', label: 'Category' },
  { key: 'captain', label: 'Captain (pays)', value: (t) => t.captain?.name },
  { key: 'captainPhone', label: 'Captain phone', value: (t) => t.captain?.phone },
  { key: 'partner', label: 'Partner', value: (t) => t.partner?.name },
  { key: 'partnerPhone', label: 'Partner phone', value: (t) => t.partner?.phone },
  { key: 'status', label: 'Status', value: (t) => TEAM_STATUS[t.status]?.label || t.status },
  { key: 'amountDue', label: 'Amount due', type: 'money' },
  { key: 'amountPaid', label: 'Received', type: 'money' },
  { key: 'createdAt', label: 'Invite sent', type: 'datetime' },
  { key: 'paymentSubmittedAt', label: 'Payment sent', type: 'datetime' },
  { key: 'reviewedAt', label: 'Reviewed', type: 'datetime' },
  { key: 'paymentNote', label: 'Reference' },
  { key: 'adminNote', label: 'Note' },
];

const STATUS_CHIPS = [
  { value: 'everything', label: 'Everything' },
  { value: 'all', label: 'Paired' },
  { value: 'invites', label: 'Open invites' },
  { value: 'awaiting_payment', label: 'Payment due' },
  { value: 'awaiting_approval', label: 'To review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

function useTeamFilters(initial) {
  const [eventSlug, setEventSlug] = useState(initial.event || 'all');
  const [category, setCategory] = useState('all');
  const [range, setRange] = useState('all');
  const [query, setQuery] = useState('');
  return { eventSlug, setEventSlug, category, setCategory, range, setRange, query, setQuery };
}

function TeamFilterBar({ f, events, extra }) {
  const event = events.find((e) => e.slug === f.eventSlug);
  return (
    <FilterBar>
      <SearchBox value={f.query} onChange={f.setQuery} placeholder="Search name, phone or email" />
      <SelectFilter
        label="Tournament"
        value={f.eventSlug}
        onChange={(value) => { f.setEventSlug(value); f.setCategory('all'); }}
        options={[{ value: 'all', label: 'All tournaments' }, ...events.map((e) => ({ value: e.slug, label: e.name }))]}
      />
      <SelectFilter
        label="Category"
        value={f.category}
        onChange={f.setCategory}
        options={[{ value: 'all', label: 'All categories' }, ...(event?.categories || []).map((c) => ({ value: c.key, label: c.label }))]}
      />
      <SelectFilter label="Date" value={f.range} onChange={f.setRange} options={RANGES.map((r) => ({ value: r.id, label: r.label }))} />
      {extra}
    </FilterBar>
  );
}

const teamText = (t) => [t.captain?.name, t.partner?.name, t.captain?.phone, t.partner?.phone, t.captain?.email, t.partner?.email, t.paymentNote, t.eventName, t.categoryLabel];

function filterSummary(f, events, extra = []) {
  const event = events.find((e) => e.slug === f.eventSlug);
  return [
    { label: 'Tournament', value: event?.name },
    { label: 'Category', value: f.category !== 'all' ? event?.categories.find((c) => c.key === f.category)?.label : '' },
    { label: 'Date', value: f.range !== 'all' ? rangeLabel(f.range) : '' },
    { label: 'Search', value: f.query.trim() },
    ...extra,
  ];
}

/** Every pair and invite, filterable, with a detail card for the one you open. */
export default function TeamsTab({ initial = {} }) {
  const { api, events } = useAdmin();
  const [status, setStatus] = useState(initial.filter && STATUS_CHIPS.some((c) => c.value === initial.filter) ? initial.filter : 'everything');
  const [teams, setTeams] = useState(null);
  const [openId, setOpenId] = useState(initial.focus?.startsWith('team-') ? Number(initial.focus.slice(5)) : null);
  const f = useTeamFilters(initial);
  const list = events || [];

  // Switching chips quickly sends several requests: only the newest one may fill the table, or a slow
  // "Everything" answer could land after "Approved" and show every pair under the Approved chip.
  const latest = useRef(0);
  const load = useCallback(async () => {
    latest.current += 1;
    const ticket = latest.current;
    setTeams(null);
    try {
      const { response, data } = await api(`/api/admin/teams?status=${encodeURIComponent(status)}`);
      if (ticket !== latest.current) return;
      if (response?.ok) setTeams(data.teams || []);
      else if (response) setTeams([]);
    } catch {
      if (ticket === latest.current) setTeams([]);
    }
  }, [api, status]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!openId || !teams) return;
    const node = document.getElementById(`team-${openId}`);
    if (node) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [openId, teams]);

  const rows = (teams || []).filter((t) => (f.eventSlug === 'all' || t.eventSlug === f.eventSlug)
    && (f.category === 'all' || t.category === f.category)
    && inRange(t.createdAt, f.range)
    && search(f.query, teamText(t)));
  const opened = rows.find((t) => t.id === openId) || (teams || []).find((t) => t.id === openId);

  const columns = [
    { key: 'pair', label: 'Pair', primary: true, render: (t) => (<><b>{t.captain?.name} &amp; {t.partner?.name}</b><small>{t.captain?.phone}</small></>) },
    { key: 'event', label: 'Tournament', render: (t) => (<>{t.eventName}<small>{t.categoryLabel}</small></>) },
    { key: 'status', label: 'Status', render: (t) => <Badge status={t.status} map={TEAM_STATUS} /> },
    { key: 'money', label: 'Amount', className: 'is-num', render: (t) => (t.amountPaid !== null && t.amountPaid !== undefined ? <b>{money(t.amountPaid)}</b> : t.amountDue ? money(t.amountDue) : '–') },
    { key: 'when', label: 'Last step', render: (t) => fmtDate(t.reviewedAt || t.paymentSubmittedAt || t.closedAt || t.createdAt) },
  ];

  return (
    <div className="adm-stack">
      <section className="glass dash-panel">
        <PanelHead kicker="Registrations" title="Pairs and invites">
          <ExportButtons
            name="pairs"
            title="Pairs and invites"
            filters={filterSummary(f, list, [{ label: 'Status', value: STATUS_CHIPS.find((c) => c.value === status)?.label }])}
            columns={TEAM_COLUMNS}
            rows={rows}
            totals={{ keys: ['amountDue', 'amountPaid'] }}
          />
        </PanelHead>
        <Chips label="Filter by status" value={status} onChange={(value) => { setStatus(value); setOpenId(null); }} options={STATUS_CHIPS} />
        <TeamFilterBar f={f} events={list} />
        {teams === null ? <Loading label="Loading pairs…" /> : (
          <>
            <Count shown={rows.length} total={teams.length} noun="pair" />
            <DataTable
              columns={columns}
              rows={rows}
              rowId={(t) => `row-team-${t.id}`}
              onRowClick={(t) => setOpenId(t.id === openId ? null : t.id)}
              empty={teams.length ? 'No pair fits these filters.' : 'Nothing here yet.'}
              caption="Pairs"
              noun="pairs"
            />
          </>
        )}
      </section>
      {opened ? (
        <div className="adm-detail">
          <TeamCard
            key={opened.id}
            team={opened}
            onReviewed={(updated) => setTeams((prev) => prev.map((t) => (t.id === updated.id ? updated : t)))}
          />
          <button type="button" className="dash-link-btn" onClick={() => setOpenId(null)}>Close details</button>
        </div>
      ) : null}
    </div>
  );
}

/** The payments waiting for review: screenshot, amount and approve / reject. */
export function PaymentsTab({ initial = {}, onReviewed }) {
  const { api, events } = useAdmin();
  const [teams, setTeams] = useState(null);
  const f = useTeamFilters(initial);
  const list = events || [];

  const load = useCallback(async () => {
    const { response, data } = await api('/api/admin/teams?status=awaiting_approval');
    if (response?.ok) setTeams(data.teams || []);
    else if (response) setTeams((prev) => prev || []);
  }, [api]);
  useEffect(() => { load().catch(() => setTeams((prev) => prev || [])); }, [load]);

  useEffect(() => {
    if (!initial.focus || !teams) return;
    const node = document.getElementById(initial.focus);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      node.classList.add('is-focus');
      setTimeout(() => node.classList.remove('is-focus'), 2600);
    }
  }, [initial.focus, teams]);

  const rows = (teams || []).filter((t) => (f.eventSlug === 'all' || t.eventSlug === f.eventSlug)
    && (f.category === 'all' || t.category === f.category)
    && inRange(t.paymentSubmittedAt, f.range)
    && search(f.query, teamText(t)));
  const due = rows.reduce((sum, t) => sum + Number(t.amountDue || 0), 0);

  return (
    <div className="adm-stack">
      <section className="glass dash-panel">
        <PanelHead kicker="Payments" title={teams && teams.length ? `${teams.length} waiting for review` : 'Payments to review'}>
          <ExportButtons
            name="payments-to-review"
            title="Payments to review"
            filters={filterSummary(f, list)}
            columns={TEAM_COLUMNS.filter((c) => !['amountPaid', 'reviewedAt', 'adminNote'].includes(c.key))}
            rows={rows}
            totals={{ keys: ['amountDue'] }}
            summary={[{ label: 'To review', value: rows.length }, { label: 'Amount', value: money(due) }]}
          />
        </PanelHead>
        <TeamFilterBar f={f} events={list} />
        {teams === null ? <Loading label="Loading payments…" /> : (
          <Count shown={rows.length} total={teams.length} noun="payment" />
        )}
        {teams && rows.length > 0 ? <p className="dash-hint">Check the screenshot, confirm the amount you received, then approve. Both players are told at once.</p> : null}
      </section>
      {teams && rows.length === 0 ? (
        <section className="glass dash-panel">
          <div className="dash-empty-box adm-empty">
            <p>{teams.length ? 'No payment fits these filters.' : 'No payments waiting. You get a notification the moment a team uploads one.'}</p>
          </div>
        </section>
      ) : null}
      <div className="adm-list">
        {rows.map((team) => (
          <TeamCard
            key={team.id}
            team={team}
            onReviewed={(updated) => {
              setTeams((prev) => prev.filter((t) => t.id !== updated.id));
              onReviewed?.();
            }}
          />
        ))}
      </div>
    </div>
  );
}
