import { backendFetch, withAdminCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function POST(req) {
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: 'Enter the admin password.' }, { status: 400 });
  try {
    const response = await backendFetch('/api/admin/login', { method: 'POST', body });
    const data = await response.json().catch(() => ({ ok: false, error: 'Admin login failed.' }));
    if (data.token) {
      const { token, ...rest } = data;
      return withAdminCookie(rest, response.status, token);
    }
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
