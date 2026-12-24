import { NextResponse } from 'next/server';
import { backendFetch, clearAuthCookie, withAuthCookie } from '@/lib/authProxy';

// Forwards the dashboard's other requests to the backend's /api/me/... with the player's session.
// Routes with their own file (teams, notifications, push, registrations...) are matched before this one.
const UNREACHABLE = "We can't reach the server right now. Please try again in a minute.";

async function forward(req, { params }, method) {
  const { path = [] } = await params;
  if (!path.length || path.some((part) => !part || part === '.' || part === '..')) {
    return NextResponse.json({ ok: false, error: 'Not found.' }, { status: 404 });
  }
  const search = new URL(req.url).search;
  const target = `/api/me/${path.map(encodeURIComponent).join('/')}${search}`;
  const body = method === 'GET' ? undefined : await req.json().catch(() => ({}));
  try {
    const response = await backendFetch(target, { method, body, auth: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Something went wrong. Please try again.' }));
    if (response.status === 401) return clearAuthCookie(data, 401);
    // A new password comes with a new login for this browser (the old ones were signed out).
    if (data.token) {
      const { token, ...rest } = data;
      return withAuthCookie(rest, response.status, token);
    }
    return NextResponse.json(data, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ ok: false, error: UNREACHABLE }, { status: 503 });
  }
}

export const GET = (req, ctx) => forward(req, ctx, 'GET');
export const POST = (req, ctx) => forward(req, ctx, 'POST');
