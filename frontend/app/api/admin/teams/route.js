import { backendFetch, clearAdminCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function GET(req) {
  // Passes the filters on: ?status= and ?event=.
  const params = new URL(req.url).searchParams;
  const query = new URLSearchParams({ status: params.get('status') || 'awaiting_approval' });
  if (params.get('event')) query.set('event', params.get('event'));
  try {
    const response = await backendFetch(`/api/admin/teams?${query}`, { admin: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not load teams.' }));
    if (response.status === 401) return clearAdminCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
