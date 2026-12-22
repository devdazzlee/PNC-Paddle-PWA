import { backendFetch, withAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ ok: false, error: 'Check the form and try again.' }, { status: 400 });
  }

  try {
    const response = await backendFetch('/api/reset-password', { method: 'POST', body });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not reset your password.' }));
    if (response.ok && data.token) {
      // Signed in with the new password. Every older session was ended by the backend.
      const { token, ...rest } = data;
      return withAuthCookie({ ...rest, signedIn: true }, response.status, token);
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
