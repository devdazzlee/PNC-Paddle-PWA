import { Suspense } from 'react';
import AuthPage from '@/components/AuthPage';
import LoginForm from '@/components/LoginForm';
import { FormSkeleton } from '@/components/DashboardSkeleton';
import { getSocialProviders } from '@/lib/socialServer';

export const metadata = {
  title: 'Log in',
  description: 'Log in to your PNC Padel player account.',
  alternates: { canonical: '/login' },
};

// Rendered per request so the Google / Facebook buttons follow the backend's settings.
export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const providers = await getSocialProviders();
  return (
    <AuthPage>
      <Suspense fallback={<FormSkeleton label="Opening login" />}>
        <LoginForm providers={providers} />
      </Suspense>
    </AuthPage>
  );
}
