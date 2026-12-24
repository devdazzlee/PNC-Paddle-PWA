// Google / Facebook sign-in: names and messages shared by the pages and the API routes.

export const SOCIAL_PROVIDERS = { google: 'Google', facebook: 'Facebook' };

export const isSocialProvider = (id) => Object.prototype.hasOwnProperty.call(SOCIAL_PROVIDERS, id);

export const socialLabel = (id) => SOCIAL_PROVIDERS[id] || 'Social';

// Short-lived cookies: state + PKCE verifier during the trip to the provider, and the details of a
// new player while they finish signing up.
export const OAUTH_COOKIE = 'pnc_oauth';
export const SOCIAL_SIGNUP_COOKIE = 'pnc_social';

// ?social=<code>&provider=<id> on /login and /signup after a sign-in that didn't finish.
export function socialNotice(searchParams) {
  const code = searchParams?.get('social');
  if (!code) return '';
  const label = socialLabel(searchParams.get('provider'));
  switch (code) {
    case 'cancelled':
      return `${label} sign-in was cancelled.`;
    case 'expired':
      return 'That sign-in took too long or was started in another browser. Please try again.';
    case 'email_exists':
      return 'You already have a PNC Padel account with this email. Log in with your email and password.';
    case 'already_linked':
      return `This ${label} account is linked to another PNC Padel account.`;
    case 'unavailable':
      return `${label} sign-in isn't available right now. Use your email instead.`;
    default:
      return `We couldn't sign you in with ${label}. Please try again.`;
  }
}
