const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const day = (iso) => iso.slice(0, 10);
export function dateParts(iso) { const [y, m, d] = day(iso).split('-').map(Number); return { y, m, d }; }
export function fmtDay(iso) { const { y, m, d } = dateParts(iso); return `${d} ${MONTHS[m - 1]} ${y}`; }
export function fmtTime(iso) {
  const [H, M] = iso.slice(11, 16).split(':').map(Number);
  return `${H % 12 || 12}:${String(M).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`;
}
export const shortNames = (n) => n.split(' / ').map((p) => p.split(' ').slice(-1)[0]).join(' / ');

// "5m ago", "Yesterday", "20 Dec": short times for the inbox and invite lists.
export function timeAgo(iso, now = Date.now()) {
  if (!iso) return '';
  const then = new Date(iso);
  const mins = Math.floor(Math.max(0, now - then.getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  const year = then.getFullYear() === new Date(now).getFullYear() ? '' : ` ${then.getFullYear()}`;
  return `${then.getDate()} ${MONTHS[then.getMonth()].slice(0, 3)}${year}`;
}
