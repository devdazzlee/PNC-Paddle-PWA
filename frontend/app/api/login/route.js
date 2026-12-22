import { backendFetch, withAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ ok: false, error: 'Check the form and try again.' }, { status: 400 });
  }

  try {
    const response = await backendFetch('/api/login', { method: 'POST', body });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not log you in.' }));
    if (data.token) {
      const { token, ...rest } = data;
      return withAuthCookie(rest, response.status, token);
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
