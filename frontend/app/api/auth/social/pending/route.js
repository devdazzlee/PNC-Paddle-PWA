import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { backendFetch } from '@/lib/authProxy';
import { SOCIAL_SIGNUP_COOKIE } from '@/lib/social';

export const dynamic = 'force-dynamic';

const EXPIRED = { ok: false, code: 'expired', error: 'This sign-in expired. Please try again.' };

// The name and email from Google / Facebook, to prefill "Finish signing up".
export async function POST() {
  const signupToken = (await cookies()).get(SOCIAL_SIGNUP_COOKIE)?.value;
  if (!signupToken) return NextResponse.json(EXPIRED, { status: 401 });
  try {
    const response = await backendFetch('/api/auth/social/pending', { method: 'POST', body: { signupToken } });
    const data = await response.json().catch(() => EXPIRED);
    const result = NextResponse.json(data, { status: response.status });
    if (response.status === 401) result.cookies.set({ name: SOCIAL_SIGNUP_COOKIE, value: '', path: '/', maxAge: 0 });
    return result;
  } catch {
    return NextResponse.json({ ok: false, error: "We can't reach the server right now. Please try again in a minute." }, { status: 503 });
  }
}
