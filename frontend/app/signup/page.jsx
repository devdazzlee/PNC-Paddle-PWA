import AuthPage from '@/components/AuthPage';
import RegisterForm from '@/components/RegisterForm';

export const metadata = {
  title: 'Create account',
  description: 'Create a PNC Padel player account to enter tournaments.',
  alternates: { canonical: '/signup' },
};

export default function SignupPage() {
  return (
    <AuthPage>
      <RegisterForm />
    </AuthPage>
  );
}
