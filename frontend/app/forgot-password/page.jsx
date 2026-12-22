import { Suspense } from 'react';
import AuthPage from '@/components/AuthPage';
import ForgotPasswordForm from '@/components/ForgotPasswordForm';
import { FormSkeleton } from '@/components/DashboardSkeleton';

export const metadata = {
  title: 'Forgot password',
  description: 'Reset your PNC Padel player account password.',
  alternates: { canonical: '/forgot-password' },
};

export default function ForgotPasswordPage() {
  return (
    <AuthPage>
      <Suspense fallback={<FormSkeleton label="Opening password reset" />}>
        <ForgotPasswordForm />
      </Suspense>
    </AuthPage>
  );
}
