import { NextResponse } from 'next/server';
import { backendFetch, clearAdminCookie } from '@/lib/authProxy';
import { clearEventsCache } from '@/lib/events';

// Forwards the admin portal's requests to the backend's /api/admin/... with the admin session.
// Routes with their own file (login, logout, me, teams/:id/review) are matched before this one.
const UNREACHABLE = "We can't reach the server right now. Please try again in a minute.";

async function forward(req, { params }, method) {
  const { path = [] } = await params;
  if (!path.length || path.some((part) => !part || part === '.' || part === '..')) {
    return NextResponse.json({ ok: false, error: 'Not found.' }, { status: 404 });
  }
  const search = new URL(req.url).search;
  const target = `/api/admin/${path.map(encodeURIComponent).join('/')}${search}`;
  const body = method === 'GET' || method === 'DELETE' ? undefined : await req.json().catch(() => ({}));
  try {
    const response = await backendFetch(target, { method, body, admin: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Something went wrong. Please try again.' }));
    if (response.status === 401) return clearAdminCookie(data, 401);
    // A saved tournament shows on the site and in dashboards straight away.
    if (method !== 'GET' && response.ok && path[0] === 'events') clearEventsCache();
    // A match changes the public schedule and standings too.
    if (method !== 'GET' && response.ok && path[0] === 'matches') clearEventsCache();
    return NextResponse.json(data, { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ ok: false, error: UNREACHABLE }, { status: 503 });
  }
}

export const GET = (req, ctx) => forward(req, ctx, 'GET');
export const POST = (req, ctx) => forward(req, ctx, 'POST');
export const PATCH = (req, ctx) => forward(req, ctx, 'PATCH');
export const DELETE = (req, ctx) => forward(req, ctx, 'DELETE');
