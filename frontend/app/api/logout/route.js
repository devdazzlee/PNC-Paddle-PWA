import { backendFetch, clearAuthCookie } from '@/lib/authProxy';

export async function POST() {
  try {
    await backendFetch('/api/logout', { method: 'POST' });
  } catch {
    // Cookie clear on the Next side is enough for the browser session.
  }
  return clearAuthCookie({ ok: true });
}
