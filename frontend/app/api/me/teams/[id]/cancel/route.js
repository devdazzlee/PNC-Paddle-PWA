import { backendFetch, clearAuthCookie } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function POST(_req, { params }) {
  const { id } = await params;
  try {
    const response = await backendFetch(`/api/me/teams/${encodeURIComponent(id)}/cancel`, { method: 'POST', auth: true });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not unpair. Please try again.' }));
    if (response.status === 401) return clearAuthCookie(data, 401);
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json(
      { ok: false, error: "We can't reach the server right now. Please try again in a minute." },
      { status: 503 },
    );
  }
}
