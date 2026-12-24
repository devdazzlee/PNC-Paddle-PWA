'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fmtDate, money } from '@/lib/eventInfo';
import {
  Badge, Count, DataTable, ExportButtons, FilterBar, Loading, PanelHead, RANGES, SearchBox, SelectFilter, TEAM_STATUS,
  inRange, matches as search, rangeLabel, useAdmin,
} from './AdminUi';

// Money in: what was received (approved payments), what is waiting for review, and what pairs still owe.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const karachiDay = (value) => new Date(new Date(value).getTime() + 5 * 3600_000).toISOString().slice(0, 10);
const dayLabel = (key) => { const [, m, d] = key.split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; };
const monthLabel = (key) => { const [y, m] = key.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
// Short labels for the chart axis and the top bar: 11,500 -> 11.5K (not 12K), 250,000 -> 250K, 1,250,000 -> 1.3M.
const oneDecimal = (x) => x.toFixed(1).replace(/\.0$/, '');
const compact = (n) => (n >= 1_000_000 ? `${oneDecimal(n / 1_000_000)}M`
  : n >= 1000 ? `${n >= 100_000 ? Math.round(n / 1000) : oneDecimal(n / 1000)}K`
    : n.toLocaleString('en-US'));

const STATUS_OPTIONS = [
  { value: 'all', label: 'Every payment' },
  { value: 'approved', label: 'Received' },
  { value: 'awaiting_approval', label: 'In review' },
  { value: 'awaiting_payment', label: 'Not paid yet' },
  { value: 'rejected', label: 'Rejected' },
];

const LEDGER_COLUMNS = [
  { key: 'when', label: 'Date', type: 'datetime', value: (p) => p.reviewedAt || p.submittedAt || p.createdAt },
  { key: 'eventName', label: 'Tournament' },
  { key: 'categoryLabel', label: 'Category' },
  { key: 'captain', label: 'Paid by', value: (p) => p.captain?.name },
  { key: 'captainPhone', label: 'Phone', value: (p) => p.captain?.phone },
  { key: 'partner', label: 'Partner', value: (p) => p.partner?.name },
  { key: 'status', label: 'Status', value: (p) => TEAM_STATUS[p.status]?.label || p.status },
  { key: 'amountDue', label: 'Amount due', type: 'money' },
  { key: 'amountPaid', label: 'Received', type: 'money' },
  { key: 'reference', label: 'Reference' },
];

const BREAKDOWN_COLUMNS = [
  { key: 'eventName', label: 'Tournament' },
  { key: 'label', label: 'Category' },
  { key: 'approved', label: 'Paid pairs', type: 'number' },
  { key: 'received', label: 'Received', type: 'money' },
  { key: 'inReview', label: 'In review', type: 'money' },
  { key: 'expected', label: 'To collect', type: 'money' },
];

function niceStep(max) {
  if (max <= 0) return 1000;
  const raw = max / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = [1, 2, 2.5, 5, 10].find((n) => n * power >= raw) || 10;
  return unit * power;
}

function useWidth(ref) {
  const [width, setWidth] = useState(640);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const update = () => setWidth(Math.max(280, node.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/** Column path: square at the baseline, 4px rounded at the data end. */
function columnPath(x, y, w, h) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

/** Money received per day (or per month over long ranges). One series, so no legend. */
function ReceivedChart({ points, unit }) {
  const ref = useRef(null);
  const width = useWidth(ref);
  const [hover, setHover] = useState(null);
  const height = 220;
  const pad = { top: 16, right: 8, bottom: 30, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = Math.max(0, ...points.map((p) => p.value));
  const step = niceStep(max);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let v = 0; v <= top + 0.5; v += step) ticks.push(v);
  const band = points.length ? plotW / points.length : plotW;
  const barW = Math.max(2, Math.min(24, band - 2, band * 0.62));
  const every = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(plotW / 64))));
  const y = (v) => pad.top + plotH - (v / top) * plotH;
  const best = points.reduce((a, b) => (b.value > (a?.value ?? -1) ? b : a), null);

  return (
    <div className="adm-chart" ref={ref}>
      <svg width={width} height={height} role="group" aria-label={`Money received per ${unit}. Highest: ${best ? `${best.label}, ${money(best.value)}` : 'none'}.`}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.left} x2={width - pad.right} y1={y(v)} y2={y(v)} className={v === 0 ? 'adm-axis' : 'adm-gridline'} />
            <text x={pad.left - 8} y={y(v)} dy="0.32em" textAnchor="end" className="adm-tick">{compact(v)}</text>
          </g>
        ))}
        {points.map((p, i) => {
          const cx = pad.left + band * i + band / 2;
          const h = Math.max(p.value > 0 ? 1 : 0, (p.value / top) * plotH);
          return (
            <g
              key={p.key}
              tabIndex={0}
              role="img"
              aria-label={`${p.label}: ${money(p.value)} from ${p.count} ${p.count === 1 ? 'payment' : 'payments'}`}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className={`adm-col${hover === i ? ' is-hover' : ''}`}
            >
              <rect x={pad.left + band * i} y={pad.top} width={band} height={plotH} fill="transparent" />
              {h > 0 ? <path d={columnPath(cx - barW / 2, y(0) - h, barW, h)} /> : null}
              {i % every === 0 ? <text x={cx} y={height - 10} textAnchor="middle" className="adm-tick">{p.short}</text> : null}
            </g>
          );
        })}
        {best && best.value > 0 && points.length <= 40 ? (() => {
          const i = points.indexOf(best);
          const cx = pad.left + band * i + band / 2;
          return <text x={cx} y={y(best.value) - 6} textAnchor="middle" className="adm-bar-label">{compact(best.value)}</text>;
        })() : null}
      </svg>
      {hover !== null && points[hover] ? (
        <div
          className="adm-tip"
          style={{ left: Math.min(width - 150, Math.max(0, pad.left + band * hover + band / 2 - 75)), top: Math.max(0, y(points[hover].value) - 64) }}
          role="status"
        >
          <b>{money(points[hover].value)}</b>
          <span>{points[hover].label} · {points[hover].count} {points[hover].count === 1 ? 'payment' : 'payments'}</span>
        </div>
      ) : null}
    </div>
  );
}

export default function EarningsTab() {
  const { api, events } = useAdmin();
  const [data, setData] = useState(null);
  const [eventSlug, setEventSlug] = useState('all');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [range, setRange] = useState('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    const { response, data: body } = await api('/api/admin/earnings');
    if (response?.ok) setData(body);
    else if (response) setData((prev) => prev || { payments: [], totals: {} });
  }, [api]);
  useEffect(() => { load().catch(() => setData((prev) => prev || { payments: [], totals: {} })); }, [load]);

  const list = events || [];
  const event = list.find((e) => e.slug === eventSlug);
  const payments = data?.payments || [];
  const scoped = payments.filter((p) => (eventSlug === 'all' || p.eventSlug === eventSlug)
    && (category === 'all' || p.category === category)
    && inRange(p.reviewedAt || p.submittedAt || p.createdAt, range)
    && search(query, [p.captain?.name, p.partner?.name, p.captain?.phone, p.reference, p.eventName]));
  const rows = scoped.filter((p) => status === 'all' || p.status === status);

  const totals = useMemo(() => {
    const t = { received: 0, inReview: 0, expected: 0, approved: 0, toReview: 0, owing: 0 };
    for (const p of scoped) {
      if (p.status === 'approved') { t.received += Number(p.amountPaid || 0); t.approved += 1; }
      if (p.status === 'awaiting_approval') { t.inReview += Number(p.amountDue || 0); t.toReview += 1; }
      if (p.status === 'awaiting_payment' || p.status === 'rejected') { t.expected += Number(p.amountDue || 0); t.owing += 1; }
    }
    return t;
  }, [scoped]);

  // Received per day, with empty days filled in; per month when the span is long.
  const series = useMemo(() => {
    const paid = scoped.filter((p) => p.status === 'approved' && (p.reviewedAt || p.submittedAt));
    if (!paid.length) return { unit: 'day', points: [] };
    const keys = paid.map((p) => karachiDay(p.reviewedAt || p.submittedAt)).sort();
    const first = new Date(`${keys[0]}T00:00:00Z`);
    const last = new Date(`${keys[keys.length - 1]}T00:00:00Z`);
    const spanDays = Math.round((last - first) / 86400000) + 1;
    const byMonth = spanDays > 62;
    const sums = new Map();
    for (const p of paid) {
      const dayKey = karachiDay(p.reviewedAt || p.submittedAt);
      const key = byMonth ? dayKey.slice(0, 7) : dayKey;
      const prev = sums.get(key) || { value: 0, count: 0 };
      sums.set(key, { value: prev.value + Number(p.amountPaid || 0), count: prev.count + 1 });
    }
    const points = [];
    const cursor = new Date(first);
    if (byMonth) cursor.setUTCDate(1);
    while (cursor <= last) {
      const key = byMonth ? cursor.toISOString().slice(0, 7) : cursor.toISOString().slice(0, 10);
      const hit = sums.get(key) || { value: 0, count: 0 };
      points.push({ key, ...hit, label: byMonth ? monthLabel(key) : dayLabel(key), short: byMonth ? monthLabel(key).slice(0, 3) : dayLabel(key) });
      if (byMonth) cursor.setUTCMonth(cursor.getUTCMonth() + 1); else cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    // A single day of payments still reads as a chart: pad a day either side.
    if (!byMonth && points.length === 1) {
      const only = new Date(`${points[0].key}T00:00:00Z`);
      const around = (n) => { const d = new Date(only); d.setUTCDate(d.getUTCDate() + n); const key = d.toISOString().slice(0, 10); return { key, value: 0, count: 0, label: dayLabel(key), short: dayLabel(key) }; };
      points.unshift(around(-1));
      points.push(around(1));
    }
    return { unit: byMonth ? 'month' : 'day', points };
  }, [scoped]);

  const breakdown = useMemo(() => {
    const map = new Map();
    for (const p of scoped) {
      const key = `${p.eventSlug}|${p.category}`;
      if (!map.has(key)) map.set(key, { key, eventName: p.eventName, label: p.categoryLabel, approved: 0, received: 0, inReview: 0, expected: 0 });
      const row = map.get(key);
      if (p.status === 'approved') { row.approved += 1; row.received += Number(p.amountPaid || 0); }
      if (p.status === 'awaiting_approval') row.inReview += Number(p.amountDue || 0);
      if (p.status === 'awaiting_payment' || p.status === 'rejected') row.expected += Number(p.amountDue || 0);
    }
    return [...map.values()].sort((a, b) => b.received - a.received);
  }, [scoped]);
  const topReceived = Math.max(1, ...breakdown.map((r) => r.received));

  const filters = [
    { label: 'Tournament', value: event?.name },
    { label: 'Category', value: category !== 'all' ? event?.categories.find((c) => c.key === category)?.label : '' },
    { label: 'Date', value: range !== 'all' ? rangeLabel(range) : '' },
    { label: 'Search', value: query.trim() },
  ];

  const ledgerColumns = [
    { key: 'when', label: 'Date', render: (p) => fmtDate(p.reviewedAt || p.submittedAt || p.createdAt) },
    { key: 'who', label: 'Pair', primary: true, render: (p) => (<><b>{p.captain?.name} &amp; {p.partner?.name}</b><small>{p.captain?.phone}</small></>) },
    { key: 'event', label: 'Tournament', render: (p) => (<>{p.eventName}<small>{p.categoryLabel}</small></>) },
    { key: 'status', label: 'Status', render: (p) => <Badge status={p.status} map={TEAM_STATUS} /> },
    { key: 'amount', label: 'Amount', className: 'is-num', render: (p) => (p.status === 'approved' ? <b>{money(p.amountPaid)}</b> : money(p.amountDue)) },
    { key: 'ref', label: 'Reference', render: (p) => p.reference || '–' },
  ];

  return (
    <div className="adm-stack">
      <section className="glass dash-panel">
        <PanelHead kicker="Money" title="Earnings">
          <ExportButtons
            name="earnings"
            title="Earnings ledger"
            filters={[...filters, { label: 'Status', value: status !== 'all' ? STATUS_OPTIONS.find((s) => s.value === status)?.label : '' }]}
            columns={LEDGER_COLUMNS}
            rows={rows}
            totals={{ keys: ['amountDue', 'amountPaid'] }}
            summary={[
              { label: 'Received', value: money(totals.received) },
              { label: 'In review', value: money(totals.inReview) },
              { label: 'To collect', value: money(totals.expected) },
            ]}
          />
        </PanelHead>
        <FilterBar>
          <SelectFilter label="Date" value={range} onChange={setRange} options={RANGES.map((r) => ({ value: r.id, label: r.label }))} />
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
          <SearchBox value={query} onChange={setQuery} placeholder="Search player, phone or reference" />
        </FilterBar>

        {!data ? <Loading label="Loading earnings…" /> : (
          <>
            <div className="adm-money">
              <div className="adm-hero">
                <span>Received</span>
                <b>{money(totals.received)}</b>
                <small>{totals.approved} approved {totals.approved === 1 ? 'payment' : 'payments'}{range !== 'all' ? ` · ${rangeLabel(range).toLowerCase()}` : ''}</small>
              </div>
              <dl className="adm-tiles">
                <div><dt>In review</dt><dd>{money(totals.inReview)}</dd><small>{totals.toReview} to check</small></div>
                <div><dt>To collect</dt><dd>{money(totals.expected)}</dd><small>{totals.owing} {totals.owing === 1 ? 'pair owes' : 'pairs owe'}</small></div>
                <div><dt>Average per pair</dt><dd>{money(totals.approved ? Math.round(totals.received / totals.approved) : 0)}</dd><small>Of approved payments</small></div>
              </dl>
            </div>

            <div className="adm-chart-card">
              <h4>Received per {series.unit}</h4>
              {series.points.length ? <ReceivedChart points={series.points} unit={series.unit} /> : <p className="dash-hint">No approved payments in this view yet.</p>}
              {series.points.length ? (
                <details className="adm-numbers">
                  <summary>Show the numbers</summary>
                  <table>
                    <thead><tr><th scope="col">{series.unit === 'day' ? 'Day' : 'Month'}</th><th scope="col">Payments</th><th scope="col">Received</th></tr></thead>
                    <tbody>{series.points.filter((p) => p.count).map((p) => <tr key={p.key}><td>{p.label}</td><td>{p.count}</td><td>{money(p.value)}</td></tr>)}</tbody>
                  </table>
                </details>
              ) : null}
            </div>
          </>
        )}
      </section>

      {data ? (
        <section className="glass dash-panel">
          <PanelHead kicker="Breakdown" title="By tournament and category">
            <ExportButtons name="earnings-by-category" title="Earnings by tournament and category" filters={filters} columns={BREAKDOWN_COLUMNS} rows={breakdown} totals={{ keys: ['approved', 'received', 'inReview', 'expected'] }} />
          </PanelHead>
          <DataTable
            rowKey={(r) => r.key}
            rows={breakdown}
            empty="No payments in this view."
            caption="Earnings by tournament and category"
            columns={[
              { key: 'what', label: 'Tournament', primary: true, render: (r) => (<><b>{r.eventName}</b><small>{r.label}</small></>) },
              { key: 'approved', label: 'Paid pairs', className: 'is-num', render: (r) => r.approved },
              {
                key: 'received', label: 'Received', className: 'is-num',
                render: (r) => (
                  <span className="adm-meter-cell">
                    <b>{money(r.received)}</b>
                    <span className="adm-meter" aria-hidden="true"><i style={{ width: `${(r.received / topReceived) * 100}%` }} /></span>
                  </span>
                ),
              },
              { key: 'review', label: 'In review', className: 'is-num', render: (r) => money(r.inReview) },
              { key: 'expected', label: 'To collect', className: 'is-num', render: (r) => money(r.expected) },
            ]}
          />
        </section>
      ) : null}

      {data ? (
        <section className="glass dash-panel">
          <PanelHead kicker="Ledger" title="Every payment" />
          <FilterBar>
            <SelectFilter label="Status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
          </FilterBar>
          <Count shown={rows.length} total={payments.length} noun="payment" />
          <DataTable noun="payments" rowKey={(p) => p.teamId} rows={rows} columns={ledgerColumns} empty="No payment fits these filters." caption="Payments" />
        </section>
      ) : null}
    </div>
  );
}
