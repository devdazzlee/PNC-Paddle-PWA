import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { COOKIE_NAME, backendFetch } from '@/lib/authProxy';
import { safeNextPath } from '@/lib/authPaths';
import { OAUTH_COOKIE, SOCIAL_SIGNUP_COOKIE, isSocialProvider } from '@/lib/social';

export const dynamic = 'force-dynamic';

const secure = process.env.NODE_ENV === 'production';

function readSaved(raw) {
  try {
    const saved = JSON.parse(Buffer.from(String(raw || ''), 'base64url').toString('utf8'));
    return saved && typeof saved.s === 'string' ? saved : null;
  } catch {
    return null;
  }
}

function sameText(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
}

// A relative Location: correct behind the proxy whatever host name the server sees.
function redirect(path) {
  const response = new NextResponse(null, { status: 303, headers: { Location: path, 'Cache-Control': 'no-store' } });
  response.cookies.set({ name: OAUTH_COOKIE, value: '', httpOnly: true, sameSite: 'lax', secure, path: '/api/oauth', maxAge: 0 });
  return response;
}

// The provider sends the browser here with ?code=&state= (or ?error= when the player cancelled).
export async function GET(req, { params }) {
  const { provider } = await params;
  if (!isSocialProvider(provider)) return NextResponse.json({ ok: false, error: 'Not found.' }, { status: 404 });

  const query = new URL(req.url).searchParams;
  const saved = readSaved((await cookies()).get(OAUTH_COOKIE)?.value);
  const from = saved?.f === '/signup' ? '/signup' : '/login';
  const next = safeNextPath(saved?.n, '/dashboard');
  const back = (code) => {
    const keep = next !== '/dashboard' ? `&next=${encodeURIComponent(next)}` : '';
    return redirect(`${from}?social=${code}&provider=${provider}${keep}`);
  };

  if (query.get('error')) return back('cancelled');
  if (!saved || saved.p !== provider || !sameText(query.get('state'), saved.s)) return back('expired');
  const code = query.get('code');
  if (!code) return back('failed');

  let response;
  let data;
  try {
    response = await backendFetch(`/api/auth/${provider}/callback`, { method: 'POST', body: { code, verifier: saved.v } });
    data = await response.json().catch(() => ({}));
  } catch {
    return back('failed');
  }

  if (response.ok && data.token) {
    const done = redirect(next);
    done.cookies.set({ name: COOKIE_NAME, value: data.token, httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 60 * 60 * 24 * 7 });
    return done;
  }
  if (response.ok && data.needsSignup && data.signupToken) {
    const finish = redirect(`/signup/social${next !== '/dashboard' ? `?next=${encodeURIComponent(next)}` : ''}`);
    finish.cookies.set({ name: SOCIAL_SIGNUP_COOKIE, value: data.signupToken, httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: 20 * 60 });
    return finish;
  }
  if (data.code === 'email_exists') return redirect(`/login?social=email_exists&provider=${provider}`);
  if (data.code === 'already_linked') return back('already_linked');
  if (data.code === 'unavailable') return back('unavailable');
  return back('failed');
}
