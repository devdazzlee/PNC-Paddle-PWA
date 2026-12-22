import { backendFetch, clearAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await backendFetch('/api/me/teams', { auth: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not load teams.' }));
    if (response.status === 401) return clearAuthCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: 'Check the form and try again.' }, { status: 400 });
  try {
    const response = await backendFetch('/api/me/teams', { method: 'POST', body, auth: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not create pair invite.' }));
    if (response.status === 401) return clearAuthCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
