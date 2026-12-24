'use client';
import { createContext, useContext, useState } from 'react';
import { exportExcel, exportPdf } from '@/lib/exporters';
import { karachiToday } from '@/lib/eventInfo';
import Icon from '../DashIcon';
import { Spinner } from '../Loader';
import { ShowMore, useShowMore } from '../ShowMore';

// Pieces every admin tab shares: the API helper, filters, the export buttons and the responsive table.

export const UNREACHABLE = "We can't reach the server right now. Please try again in a minute.";

export const AdminContext = createContext(null);
export const useAdmin = () => useContext(AdminContext);

/** fetch → { response, data }. A 401 signs the admin out (AdminClient handles it). */
export async function getJson(url, options) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

export const jsonBody = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

// ---- Statuses ----

export const TEAM_STATUS = {
  awaiting_partner: { label: 'Invite open', tone: '' },
  awaiting_payment: { label: 'Waiting for payment', tone: 'open' },
  awaiting_approval: { label: 'To review', tone: 'on' },
  approved: { label: 'Approved', tone: 'on' },
  rejected: { label: 'Payment rejected', tone: 'no' },
  cancelled: { label: 'Cancelled', tone: '' },
};

export const PLAYER_STATUS = {
  new: { label: 'Account created', tone: '', hint: 'Signed up, no invite yet' },
  no_pair: { label: 'No pair', tone: '', hint: 'Had an invite or pair that ended' },
  invited: { label: 'Invite open', tone: 'open', hint: 'Sent or got a pair invite' },
  payment_due: { label: 'Paired, payment due', tone: 'open', hint: 'Pair confirmed, fee not uploaded' },
  rejected: { label: 'Payment rejected', tone: 'no', hint: 'Needs to upload again' },
  in_review: { label: 'Payment in review', tone: 'on', hint: 'Waiting for your review' },
  registered: { label: 'Registered', tone: 'on', hint: 'Team approved' },
};

export const MATCH_STATUS = {
  scheduled: { label: 'Scheduled', tone: 'open' },
  live: { label: 'Live', tone: 'on' },
  finished: { label: 'Finished', tone: '' },
  cancelled: { label: 'Cancelled', tone: 'no' },
};

export function Badge({ status, map }) {
  const item = map[status] || { label: status, tone: '' };
  return <span className={`dash-badge ${item.tone}`}>{item.label}</span>;
}

// ---- Date ranges (Karachi days) ----

export const RANGES = [
  { id: 'all', label: 'All time' },
  { id: 'today', label: 'Today' },
  { id: '7', label: 'Last 7 days' },
  { id: '30', label: 'Last 30 days' },
  { id: '90', label: 'Last 90 days' },
  { id: 'month', label: 'This month' },
];

const karachiDay = (value) => new Date(new Date(value).getTime() + 5 * 3600_000).toISOString().slice(0, 10);

/** Is the timestamp inside the range? "Upcoming" ranges (next 7 days) are for the schedule. */
export function inRange(value, range) {
  if (range === 'all' || !range) return true;
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const today = karachiToday();
  const day = karachiDay(value);
  if (range === 'today') return day === today;
  if (range === 'month') return day.slice(0, 7) === today.slice(0, 7);
  const days = Number(range);
  const from = new Date(`${today}T00:00:00+05:00`).getTime() - (days - 1) * 86400000;
  return date.getTime() >= from;
}

export const rangeLabel = (id) => RANGES.find((item) => item.id === id)?.label || '';

// ---- Filters ----

export function FilterBar({ children }) {
  return <div className="adm-bar" role="search">{children}</div>;
}

export function SearchBox({ value, onChange, placeholder = 'Search' }) {
  return (
    <label className="adm-search">
      <Icon name="search" />
      <span className="sr-only">{placeholder}</span>
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function SelectFilter({ label, value, onChange, options }) {
  return (
    <label className={`adm-select${value && value !== 'all' ? ' is-set' : ''}`}>
      <span>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Chips({ value, onChange, options, label }) {
  return (
    <div className="adm-pills" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          className={`adm-pill ${value === option.value ? 'is-on' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined ? <small>{option.count}</small> : null}
        </button>
      ))}
    </div>
  );
}

/** Case-insensitive search across a row's fields. */
export function matches(query, values) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return values.some((value) => String(value ?? '').toLowerCase().includes(q));
}

// ---- Export ----

/**
 * Excel and PDF of what the tab shows. `filters` is [{ label, value }] for the active filters, printed
 * at the top of both files; `totals` is { keys: [column keys to add up] }.
 */
export function ExportButtons({ name, title, filters = [], columns, rows, totals = null, summary = [] }) {
  const [busy, setBusy] = useState('');
  const { setError } = useAdmin() || {};
  async function run(kind) {
    setBusy(kind);
    try {
      const job = { name, title, filters, columns, rows, totals, summary };
      if (kind === 'pdf') await exportPdf(job);
      else exportExcel(job);
    } catch (error) {
      console.error('Export failed', error);
      setError?.('The export failed. Please try again.');
    } finally {
      setBusy('');
    }
  }
  return (
    <div className="adm-export" role="group" aria-label={`Export ${title}`}>
      <button type="button" className="adm-export-btn" onClick={() => run('xlsx')} disabled={!!busy} title="Download as Excel">
        {busy === 'xlsx' ? <Spinner size="xs" /> : <Icon name="sheet" />}
        <span>Excel</span>
      </button>
      <button type="button" className="adm-export-btn" onClick={() => run('pdf')} disabled={!!busy} title="Download as PDF">
        {busy === 'pdf' ? <Spinner size="xs" /> : <Icon name="file" />}
        <span>PDF</span>
      </button>
    </div>
  );
}

// ---- Table ----

/**
 * A table on wide screens, stacked cards on phones (each cell carries its label).
 * columns: [{ key, label, render(row), className, primary }]. `primary` is the card's heading on phones.
 */
export function DataTable({ columns, rows, rowKey = (row) => row.id, rowId, onRowClick, empty = 'Nothing here yet.', caption, dense = false, pageSize = 50, noun = 'rows' }) {
  const pager = useShowMore(rows, { pageSize });
  if (!rows.length) return <div className="dash-empty-box adm-empty"><p>{empty}</p></div>;
  return (
    <>
      <div className={`adm-table-wrap${dense ? ' is-dense' : ''}`}>
        <table className="adm-table">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead>
            <tr>{columns.map((column) => <th key={column.key} scope="col" className={column.className || ''}>{column.label}</th>)}</tr>
          </thead>
          <tbody>
            {pager.shown.map((row) => (
              <tr
                key={rowKey(row)}
                id={rowId ? rowId(row) : undefined}
                className={onRowClick ? 'is-click' : ''}
                onClick={onRowClick ? (e) => { if (!e.target.closest('a,button,input,select,textarea,label')) onRowClick(row); } : undefined}
              >
                {columns.map((column) => (
                  <td key={column.key} data-label={column.label} className={`${column.className || ''}${column.primary ? ' is-primary' : ''}`}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ShowMore pager={pager} noun={noun} />
    </>
  );
}

export function PanelHead({ kicker, title, children }) {
  return (
    <div className="dash-panel-head adm-head">
      <div>
        {kicker ? <p className="rk">{kicker}</p> : null}
        <h3>{title}</h3>
      </div>
      {children ? <div className="adm-head-actions">{children}</div> : null}
    </div>
  );
}

export function Loading({ label }) {
  return <p className="dash-hint adm-loading"><Spinner size="xs" /> {label}</p>;
}

/** Shown count: "12 of 40". */
export function Count({ shown, total, noun, plural = `${noun}s` }) {
  return (
    <p className="adm-count" aria-live="polite">
      {shown === total ? `${total} ${total === 1 ? noun : plural}` : `${shown} of ${total} ${plural}`}
    </p>
  );
}
