import { backend, backendFetch, clearAuthCookie, getAuthToken } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await backendFetch('/api/me', { auth: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not load your profile.' }));
    if (response.status === 401) {
      return clearAuthCookie(data, 401);
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}

export async function PATCH(req) {
  try {
    const token = await getAuthToken();
    if (!token) return clearAuthCookie({ ok: false, error: 'Please log in.' }, 401);

    const formData = await req.formData();
    const response = await fetch(`${backend}/api/me`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not save your profile.' }));
    if (response.status === 401) return clearAuthCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
