import { Suspense } from 'react';
import AuthPage from '@/components/AuthPage';
import RegisterForm from '@/components/RegisterForm';
import { FormSkeleton } from '@/components/DashboardSkeleton';
import { getSocialProviders } from '@/lib/socialServer';

export const metadata = {
  title: 'Create account',
  description: 'Create a PNC Padel player account to enter tournaments.',
  alternates: { canonical: '/signup' },
};

// Rendered per request so the Google / Facebook buttons follow the backend's settings.
export const dynamic = 'force-dynamic';

export default async function SignupPage() {
  const providers = await getSocialProviders();
  return (
    <AuthPage>
      <Suspense fallback={<FormSkeleton label="Opening sign up" />}>
        <RegisterForm providers={providers} />
      </Suspense>
    </AuthPage>
  );
}
