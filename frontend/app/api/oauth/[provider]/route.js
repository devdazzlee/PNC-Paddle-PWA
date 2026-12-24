import { NextResponse } from 'next/server';
import { backendFetch } from '@/lib/authProxy';
import { safeNextPath } from '@/lib/authPaths';
import { OAUTH_COOKIE, isSocialProvider } from '@/lib/social';

export const dynamic = 'force-dynamic';

function backTo(from, provider, code) {
  return new NextResponse(null, {
    status: 303,
    headers: { Location: `${from}?social=${code}&provider=${provider}`, 'Cache-Control': 'no-store' },
  });
}

// "Continue with Google / Facebook": remember state + verifier in a 10-minute cookie, then go to the provider.
export async function GET(req, { params }) {
  const { provider } = await params;
  if (!isSocialProvider(provider)) return NextResponse.json({ ok: false, error: 'Not found.' }, { status: 404 });

  const query = new URL(req.url).searchParams;
  const from = query.get('from') === 'signup' ? '/signup' : '/login';
  const next = safeNextPath(query.get('next'), '/dashboard');

  let data;
  try {
    const response = await backendFetch(`/api/auth/${provider}/start`, { method: 'POST', body: {} });
    data = await response.json().catch(() => ({}));
    if (!response.ok || !data.url) return backTo(from, provider, 'unavailable');
  } catch {
    return backTo(from, provider, 'unavailable');
  }

  const saved = Buffer.from(JSON.stringify({ p: provider, s: data.state, v: data.verifier || '', n: next, f: from })).toString('base64url');
  const response = NextResponse.redirect(data.url, 302);
  response.headers.set('Cache-Control', 'no-store');
  response.cookies.set({
    name: OAUTH_COOKIE,
    value: saved,
    httpOnly: true,
    sameSite: 'lax', // sent when the provider sends the browser back (a top-level GET)
    secure: process.env.NODE_ENV === 'production',
    path: '/api/oauth',
    maxAge: 600,
  });
  return response;
}
