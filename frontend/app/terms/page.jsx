import Link from 'next/link';
import SubPage from '@/components/SubPage';
import { SITE } from '@/lib/site';

export const metadata = {
  title: 'Terms of service',
  description: 'The terms for using PNC Padel: player accounts, tournament entries, entry fees, refunds and fair play.',
  alternates: { canonical: '/terms' },
};

const UPDATED = '24 December 2026';

export default function Terms() {
  const mail = <a href={`mailto:${SITE.email}`}>{SITE.email}</a>;
  return (
    <SubPage
      title="Terms of service"
      trail={[['Terms', '/terms']]}
      lead={`The terms for using this site, your player account and ${SITE.name} tournaments. By creating an account or entering a tournament, you agree to them. Last updated ${UPDATED}.`}
    >
      <div className="glass pad legal">
        <h2>Your account</h2>
        <ul>
          <li>Use your real name, email and phone number, and keep them up to date. One account per person.</li>
          <li>Keep your password private. You are responsible for what happens on your account.</li>
          <li>If you are under 18, you need a parent or guardian&apos;s permission to create an account and play.</li>
        </ul>
        <p>How we handle your information is explained in our <Link href="/privacy">privacy policy</Link>.</p>

        <h2>Entering a tournament</h2>
        <ul>
          <li>Each tournament page shows its dates, venue, categories, entry fee and rules. Enter the category that matches your level.</li>
          <li>You enter as a pair. The player who sent the pair invite pays the entry fee for both players and uploads the payment screenshot.</li>
          <li>Your place is confirmed only when the club has checked and approved the payment. If we can&apos;t verify a payment, we ask you to upload it again.</li>
          <li>We may refuse or cancel an entry, for example if a category is full or the details given are false. A fake or edited payment screenshot cancels the entry.</li>
        </ul>

        <h2>Fees and refunds</h2>
        <ul>
          <li>Entry fees are shown per player on each tournament page and are paid by transfer to the account shown there.</li>
          <li>If the club cancels a tournament, players who paid are contacted about refunds.</li>
          <li>If you withdraw after your entry is approved, a refund is at the club&apos;s discretion.</li>
        </ul>

        <h2>Changes to tournaments</h2>
        <p>Dates, times, the venue, the format and the match schedule can change. When they do, we tell registered players through their account.</p>

        <h2>Fair play and safety</h2>
        <ul>
          <li>Follow the tournament rules and the venue&apos;s rules, accept the decisions of the referee and the club, and treat other players, staff and the venue with respect.</li>
          <li>We may remove a player who breaks the rules or behaves badly. The entry fee is not refunded in that case.</li>
          <li>Padel is a physical sport. Play only if you are fit to, and at your own risk. {SITE.name} is not responsible for injuries or for lost or damaged belongings, except where the law says otherwise.</li>
        </ul>

        <h2>Results, photos and videos</h2>
        <p>We publish schedules, live scores, results and leaderboards with player names. Matches may be photographed or filmed, and we may share the photos and videos on this site and online.</p>

        <h2>Using this site</h2>
        <ul>
          <li>Don&apos;t create fake accounts, try to get into other players&apos; accounts or the admin area, or misuse the site in any other way.</li>
          <li>We work to keep the site and live scores accurate and available, but they may sometimes be delayed or unavailable. If a score here differs from the official result, the official result counts.</li>
          <li>You can delete your account at any time, as explained in the privacy policy. We may suspend or close accounts that break these terms.</li>
        </ul>

        <h2>Changes to these terms</h2>
        <p>We may update these terms. The date at the top shows the latest version, and using the site after a change means you accept the new terms. These terms are governed by the laws of Pakistan.</p>

        <h2>Contact</h2>
        <p>Questions about these terms: {mail}.</p>
      </div>
    </SubPage>
  );
}
