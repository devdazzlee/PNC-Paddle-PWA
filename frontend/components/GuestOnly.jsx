'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { safeNextPath } from '@/lib/authPaths';
import { useAuth } from './AuthProvider';
import { FormSkeleton } from './DashboardSkeleton';
import Loader from './Loader';

// Shows the form to logged-out visitors. A logged-in player goes to ?next= or the dashboard.
// This is the only place that redirects after login or signup, so there is one navigation, not two.
export default function GuestOnly({ children, redirectTo = '/dashboard' }) {
  const { status } = useAuth();
  const router = useRouter();

  // Load the dashboard in the background while the form is open, so it opens at once after login.
  useEffect(() => {
    if (status === 'unauthenticated' || status === 'error') router.prefetch(redirectTo);
  }, [status, redirectTo, router]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    const next = new URLSearchParams(window.location.search).get('next');
    router.replace(safeNextPath(next, redirectTo));
  }, [status, redirectTo, router]);

  if (status === 'loading') {
    return <FormSkeleton label="Checking your account" />;
  }

  if (status === 'authenticated') {
    return <Loader label="Opening your dashboard" />;
  }

  // Logged out, or the server could not be reached: show the form either way.
  return children;
}
