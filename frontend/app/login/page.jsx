import { Suspense } from 'react';
import AuthPage from '@/components/AuthPage';
import LoginForm from '@/components/LoginForm';
import { FormSkeleton } from '@/components/DashboardSkeleton';

export const metadata = {
  title: 'Log in',
  description: 'Log in to your PNC Padel player account.',
  alternates: { canonical: '/login' },
};

export default function LoginPage() {
  return (
    <AuthPage>
      <Suspense fallback={<FormSkeleton label="Opening login" />}>
        <LoginForm />
      </Suspense>
    </AuthPage>
  );
}
