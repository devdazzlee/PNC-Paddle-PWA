// Pages only for logged-out visitors. Sending a logged-in player back to one would loop.
const GUEST_ONLY = [
  /^\/login(?:[/?#]|$)/,
  /^\/signup(?:[/?#]|$)/,
  /^\/forgot-password(?:[/?#]|$)/,
  /^\/reset-password(?:[/?#]|$)/,
  /^\/events\/[^/?#]+\/register(?:[/?#]|$)/,
];

// Accepts a ?next= value only when it is a path on this site. Anything else gets the fallback.
export function safeNextPath(value, fallback = '/dashboard') {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  if (GUEST_ONLY.some((pattern) => pattern.test(value))) return fallback;
  return value;
}
