import { NextResponse } from 'next/server';

// Placeholder handler. Connect it to your database or email service before launch.
export async function POST(req) {
  const b = await req.json().catch(() => null);
  if (!b || !b.name || !b.partner || !b.email || !b.phone || !b.event) return NextResponse.json({ ok: false }, { status: 400 });
  console.log('registration', { event: b.event, name: b.name, partner: b.partner, email: b.email, phone: b.phone });
  return NextResponse.json({ ok: true });
}
