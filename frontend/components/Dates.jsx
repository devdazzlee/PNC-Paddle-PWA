import { day, dateParts, fmtDay } from '@/lib/format';

export function Dates({ start, end }) {
  if (day(start) === day(end)) return <time dateTime={day(start)}>{fmtDay(start)}</time>;
  const a = dateParts(start), b = dateParts(end), same = a.y === b.y && a.m === b.m;
  return (<><time dateTime={day(start)}>{same ? String(a.d) : fmtDay(start)}</time> to <time dateTime={day(end)}>{fmtDay(end)}</time></>);
}
export const Day = ({ iso }) => <time dateTime={day(iso)}>{fmtDay(iso)}</time>;
