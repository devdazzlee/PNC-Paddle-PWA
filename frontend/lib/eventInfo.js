import { dateParts, fmtDay, fmtTime } from './format';

// Tournament helpers shared by the site, the player dashboard and the admin portal.

export const PHASE_LABEL = {
  draft: 'Draft',
  open: 'Registration open',
  closed: 'Registration closed',
  live: 'Happening now',
  finished: 'Finished',
  cancelled: 'Cancelled',
};

export const PHASE_TONE = { open: 'open', live: 'on', cancelled: 'no' };

/** Same rules as the backend (backend/src/events.js), worked out again here so a page left open stays right. */
export function eventPhase(event, now = Date.now()) {
  if (!event) return 'closed';
  if (event.status === 'draft') return 'draft';
  if (event.status === 'cancelled') return 'cancelled';
  const start = new Date(event.start).getTime();
  const end = new Date(event.end || event.start).getTime();
  const deadline = event.deadline ? new Date(event.deadline).getTime() : start;
  if (now > end) return 'finished';
  if (now >= start) return 'live';
  if (event.registration === 'closed' || now > deadline) return 'closed';
  return 'open';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "10–15 Feb 2027", or "10 February 2027 – 2 March 2027" across months. */
export function fmtRange(event) {
  if (!event?.start) return '';
  const a = dateParts(event.start);
  const b = dateParts(event.end || event.start);
  if (a.y === b.y && a.m === b.m) {
    return a.d === b.d ? fmtDay(event.start) : `${a.d}–${b.d} ${MONTHS[a.m - 1]} ${a.y}`;
  }
  return `${fmtDay(event.start)} – ${fmtDay(event.end)}`;
}

export const money = (n) => `PKR ${Number(n || 0).toLocaleString('en-US')}`;

/** "Fri 5 Mar, 7:00 PM" from a Karachi-time ISO string. */
export function fmtWhen(iso) {
  if (!iso) return 'Time to be announced';
  const { y, m, d } = dateParts(iso);
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday} ${d} ${MONTHS[m - 1]}, ${fmtTime(iso)}`;
}

/** "Friday 5 March 2027": day headings in the schedule. */
export function fmtDayLong(iso) {
  const { y, m, d } = dateParts(iso);
  const weekday = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday} ${fmtDay(iso)}`;
}

// Times are typed and shown in Karachi time (UTC+5 all year), whatever the admin's own clock says.

/** "2027-03-05T19:00:00+05:00" → "2027-03-05T19:00" for a datetime-local input. */
export function toInputValue(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() + 5 * 3600_000).toISOString().slice(0, 16);
}

/** "2027-03-05T19:00" from a datetime-local input → "2027-03-05T19:00:00+05:00". */
export function fromInputValue(value) {
  if (!value) return '';
  return `${value.length === 16 ? `${value}:00` : value.slice(0, 19)}+05:00`;
}

/** Today's date in Karachi, "2027-03-05". */
export function karachiToday(now = Date.now()) {
  return new Date(now + 5 * 3600_000).toISOString().slice(0, 10);
}

const KARACHI_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi' });
const KARACHI_DATETIME = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Karachi',
});

/** "24 Dec 2026" in Karachi time, from any timestamp (database times come back in UTC). */
export function fmtDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : KARACHI_DATE.format(date);
}

/** "24 Dec 2026, 3:05 pm" in Karachi time. */
export function fmtDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : KARACHI_DATETIME.format(date);
}
