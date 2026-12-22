import { backendFetch, clearAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await backendFetch('/api/me/registrations', { auth: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not load your registrations.' }));
    if (response.status === 401) {
      return clearAuthCookie(data, 401);
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ ok: false, error: 'Choose an event to join.' }, { status: 400 });
  }

  try {
    const response = await backendFetch('/api/me/registrations', {
      method: 'POST',
      body,
      auth: true,
    });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not register for this event.' }));
    if (response.status === 401) {
      return clearAuthCookie(data, 401);
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
