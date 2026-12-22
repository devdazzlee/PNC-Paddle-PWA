import SubPage from '@/components/SubPage';
import InstallGuide from '@/components/InstallGuide';

export const metadata = {
  title: 'Install PNC Padel',
  description: 'Install PNC Padel on Android or iPhone for faster access and real phone notifications.',
  alternates: { canonical: '/install' },
};

export default function InstallPage() {
  return (
    <SubPage
      title="Install PNC Padel"
      trail={[['Install', '/install']]}
      lead="Add PNC Padel to your Android phone or iPhone, then allow notifications to get pair invites and payment updates even when the app is closed."
    >
      <InstallGuide />
    </SubPage>
  );
}
