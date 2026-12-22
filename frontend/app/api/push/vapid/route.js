import { backend } from '@/lib/authProxy';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const response = await fetch(`${backend}/api/push/vapid`, { cache: 'no-store' });
    const data = await response.json().catch(() => ({ ok: false, error: 'Push is unavailable.' }));
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ ok: false, error: 'Push is unavailable.' }, { status: 503 });
  }
}
