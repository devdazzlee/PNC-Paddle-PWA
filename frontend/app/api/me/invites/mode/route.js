import { backendFetch, clearAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: 'Choose how your pair is picked.' }, { status: 400 });
  try {
    const response = await backendFetch('/api/me/invites/mode', { method: 'POST', body, auth: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not change how your pair is picked.' }));
    if (response.status === 401) return clearAuthCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
