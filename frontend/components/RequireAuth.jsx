'use client';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';
import DashboardSkeleton from './DashboardSkeleton';
import Loader from './Loader';

function loginTarget(reason, pathname) {
  if (reason === 'logout') return '/login?loggedOut=1';
  // Keep the query, so a link like /dashboard?tab=register&event=x lands on the same place after login.
  const search = typeof window === 'undefined' ? '' : window.location.search;
  const params = new URLSearchParams({ next: `${pathname || '/dashboard'}${search}` });
  if (reason === 'expired') params.set('expired', '1');
  return `/login?${params}`;
}

export default function RequireAuth({ children }) {
  const { status, reason, retry } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace(loginTarget(reason, pathname));
    }
  }, [status, reason, pathname, router]);

  if (status === 'loading') {
    return <DashboardSkeleton label="Preparing your dashboard" />;
  }

  if (status === 'error') {
    return (
      <div className="dsh-error" role="alert">
        <p className="err">We couldn&apos;t reach the server to check your login.</p>
        <button type="button" className="btn o" style={{ marginTop: 16 }} onClick={() => retry()}>Try again</button>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Loader label={reason === 'logout' ? 'Logging you out' : 'Taking you to login'} />;
  }

  return children;
}
