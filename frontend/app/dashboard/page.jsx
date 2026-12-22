import Header from '@/components/Header';
import DashboardClient from '@/components/DashboardClient';

export const metadata = {
  title: 'Player dashboard',
  description: 'Your PNC Padel profile, registrations, and upcoming events.',
  alternates: { canonical: '/dashboard' },
};

export default function DashboardPage() {
  return (
    <>
      <Header />
      <DashboardClient />
    </>
  );
}
