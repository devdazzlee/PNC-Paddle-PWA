const staging = process.env.NEXT_PUBLIC_SITE_ENV !== 'production';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false, // keeps the 3D scene from mounting twice in dev
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    // Staging and preview domains must never be indexed.
    return staging ? [{ source: '/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] }] : [];
  },
};
export default nextConfig;
