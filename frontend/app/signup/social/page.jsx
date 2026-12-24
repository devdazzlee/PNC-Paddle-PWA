import AuthPage from '@/components/AuthPage';
import SocialSignupForm from '@/components/SocialSignupForm';

export const metadata = {
  title: 'Finish signing up',
  robots: { index: false, follow: false },
};

export default function SocialSignupPage() {
  return (
    <AuthPage>
      <SocialSignupForm />
    </AuthPage>
  );
}
