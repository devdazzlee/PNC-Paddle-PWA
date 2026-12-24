import { backend } from './authProxy';
import { isSocialProvider } from './social';

// Which "Continue with …" buttons to show: the providers the backend has keys for.
// No buttons when the backend can't be reached, so a button never leads to an error.
export async function getSocialProviders() {
  try {
    const response = await fetch(`${backend}/api/auth/providers`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (!response.ok) return [];
    const data = await response.json();
    return (data.providers || []).filter((p) => isSocialProvider(p.id)).map((p) => ({ id: p.id, label: p.label }));
  } catch {
    return [];
  }
}
