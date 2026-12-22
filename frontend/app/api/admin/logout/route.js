import { backendFetch, clearAdminCookie } from '@/lib/authProxy';

export async function POST() {
  try {
    await backendFetch('/api/admin/logout', { method: 'POST' });
  } catch {
    // ignore
  }
  return clearAdminCookie({ ok: true });
}
