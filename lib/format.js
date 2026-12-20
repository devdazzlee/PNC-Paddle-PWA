const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const day = (iso) => iso.slice(0, 10);
export function dateParts(iso) { const [y, m, d] = day(iso).split('-').map(Number); return { y, m, d }; }
export function fmtDay(iso) { const { y, m, d } = dateParts(iso); return `${d} ${MONTHS[m - 1]} ${y}`; }
export function fmtTime(iso) {
  const [H, M] = iso.slice(11, 16).split(':').map(Number);
  return `${H % 12 || 12}:${String(M).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`;
}
export const shortNames = (n) => n.split(' / ').map((p) => p.split(' ').slice(-1)[0]).join(' / ');
