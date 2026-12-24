import SubPage from '@/components/SubPage';
import { SITE } from '@/lib/site';

export const metadata = {
  title: 'Privacy policy',
  description: 'What PNC Padel collects when you create a player account, how it is used, and how to delete your data.',
  alternates: { canonical: '/privacy' },
};

const UPDATED = '24 December 2026';

export default function Privacy() {
  const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
  return (
    <SubPage
      title="Privacy policy"
      trail={[['Privacy', '/privacy']]}
      lead={`How ${SITE.name} handles your information when you use this site and your player account. Last updated ${UPDATED}.`}
    >
      <div className="glass pad legal">
        <h2>What we collect</h2>
        <ul>
          <li><b>Account details:</b> your name, email, phone number, and a profile photo if you add one.</li>
          <li><b>Google or Facebook sign-in:</b> if you use it, we receive your name, email and the account ID that Google or Facebook gives us. We never see your Google or Facebook password.</li>
          <li><b>Tournament entries:</b> pair invites you send and receive, your teams, and the payment screenshots and transaction notes you upload.</li>
          <li><b>Notifications:</b> if you turn them on, the browser subscription needed to send them to your device.</li>
        </ul>

        <h2>How we use it</h2>
        <ul>
          <li>To run your account and log you in.</li>
          <li>To let other players find you by phone number and invite you to pair. They see your name and photo.</li>
          <li>To check entry payments and confirm your registration.</li>
          <li>To send you notifications and emails about your account, invites and tournaments.</li>
        </ul>
        <p>We do not sell your information or use it for advertising.</p>

        <h2>Who can see it</h2>
        <p>Club staff see your details and payment screenshots to manage tournaments. Your pair sees your name and phone number. Published results show player names.</p>

        <h2>Deleting your data</h2>
        <p>To delete your account and the information linked to it, email {mail} from the email address on your account. We delete it within 30 days, except results of tournaments you played.</p>
        <p>If you signed in with Facebook, you can also remove {SITE.name} in Facebook under Settings &amp; privacy, Settings, Apps and websites, then email us to delete your account.</p>

        <h2>Contact</h2>
        <p>Questions about your data: {mail}.</p>
      </div>
    </SubPage>
  );
}
