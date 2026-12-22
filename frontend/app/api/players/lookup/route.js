import { backendFetch, clearAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function GET(req) {
  const params = new URL(req.url).searchParams;
  const digits = (params.get('phone') || '').replace(/\D/g, '');
  const event = params.get('event') || '';
  // With an event, the backend also says whether this player can be invited to it.
  const query = new URLSearchParams({ phone: digits });
  if (event) query.set('event', event);
  try {
    const response = await backendFetch(`/api/players/lookup?${query}`, { auth: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Lookup failed.' }));
    if (response.status === 401) return clearAuthCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
