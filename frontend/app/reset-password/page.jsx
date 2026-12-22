import { Suspense } from 'react';
import AuthPage from '@/components/AuthPage';
import ResetPasswordForm from '@/components/ResetPasswordForm';
import { FormSkeleton } from '@/components/DashboardSkeleton';

export const metadata = {
  title: 'Reset password',
  description: 'Choose a new password for your PNC Padel player account.',
  alternates: { canonical: '/reset-password' },
  // The reset token is in this page's URL. Don't send it to other sites in the Referer header.
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <AuthPage>
      <Suspense fallback={<FormSkeleton label="Opening password reset" />}>
        <ResetPasswordForm />
      </Suspense>
    </AuthPage>
  );
}
