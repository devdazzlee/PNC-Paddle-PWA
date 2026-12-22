import { backendFetch, withAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function POST(req) {
  try {
    const formData = await req.formData();
    const response = await backendFetch('/api/register', { method: 'POST', formData });
    const data = await response.json().catch(() => ({ ok: false, error: 'Registration could not be saved.' }));
    if (response.ok && data.token) {
      // The new account is signed in straight away. The token stays in the httpOnly cookie only.
      const { token, ...rest } = data;
      return withAuthCookie({ ...rest, signedIn: true }, response.status, token);
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
