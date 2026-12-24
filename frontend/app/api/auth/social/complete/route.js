import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { backendFetch, withAuthCookie } from '@/lib/authProxy';
import { SOCIAL_SIGNUP_COOKIE } from '@/lib/social';

export const dynamic = 'force-dynamic';

const clearSignup = (response) => {
  response.cookies.set({ name: SOCIAL_SIGNUP_COOKIE, value: '', path: '/', maxAge: 0 });
  return response;
};

// Creates the account of a player who came from Google / Facebook, and logs them in.
export async function POST(req) {
  const signupToken = (await cookies()).get(SOCIAL_SIGNUP_COOKIE)?.value;
  if (!signupToken) {
    return NextResponse.json({ ok: false, code: 'expired', error: 'This sign-in expired. Please try again.' }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ ok: false, error: 'Check the form and try again.' }, { status: 400 });

  try {
    const response = await backendFetch('/api/auth/social/complete', {
      method: 'POST',
      body: { signupToken, name: body.name, phone: body.phone, email: body.email },
    });
    const data = await response.json().catch(() => ({ ok: false, error: 'Could not create your account.' }));
    if (data.token) {
      const { token, ...rest } = data;
      return clearSignup(withAuthCookie(rest, response.status, token));
    }
    const result = NextResponse.json(data, { status: response.status });
    return response.status === 401 ? clearSignup(result) : result;
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
