import { NextResponse } from 'next/server';
import { getEventDetail } from '@/lib/events';

// One tournament with its schedule and standings.
export async function GET(_req, { params }) {
  const { slug } = await params;
  const detail = await getEventDetail(slug);
  if (!detail) return NextResponse.json({ ok: false, error: 'Tournament not found.' }, { status: 404 });
  return NextResponse.json({ ok: true, ...detail }, { headers: { 'Cache-Control': 'no-store' } });
}
