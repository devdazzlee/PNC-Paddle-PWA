import { NextResponse } from 'next/server';
import { getEvents } from '@/lib/events';

// Published tournaments, for the player dashboard.
export async function GET() {
  const events = await getEvents();
  return NextResponse.json({ ok: true, events }, { headers: { 'Cache-Control': 'no-store' } });
}
