import { backendFetch, clearAdminCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function POST(req, { params }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: 'Choose approve or reject.' }, { status: 400 });
  try {
    const response = await backendFetch(`/api/admin/teams/${id}/review`, { method: 'POST', body, admin: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not review team.' }));
    if (response.status === 401) return clearAdminCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
