import { backend, getAuthToken, clearAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function POST(req, { params }) {
  const { id } = await params;
  try {
    const token = await getAuthToken();
    if (!token) return clearAuthCookie({ ok: false, error: 'Please log in.' }, 401);

    const formData = await req.formData();
    const response = await fetch(`${backend}/api/me/teams/${id}/payment`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
      cache: 'no-store',
    });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not upload payment.' }));
    if (response.status === 401) return clearAuthCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
