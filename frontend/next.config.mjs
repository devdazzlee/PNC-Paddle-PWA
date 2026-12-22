const staging = process.env.NEXT_PUBLIC_SITE_ENV !== 'production';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // keeps the 3D scene from mounting twice in dev
  eslint: { ignoreDuringBuilds: true },
  async redirects() {
    // Accounts are no longer tied to one event. Old per-event signup links go to the one signup page.
    return [{ source: '/events/:slug/register', destination: '/signup', permanent: false }];
  },
  async headers() {
    // Staging and preview domains must never be indexed.
    return staging ? [{ source: '/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }] : [];
  },
};
export default nextConfig;
