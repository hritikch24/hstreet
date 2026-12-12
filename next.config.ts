import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { formats: ['image/avif', 'image/webp'] },
  // A stray lockfile one level up would otherwise be picked as the root.
  turbopack: { root: import.meta.dirname },
  // Baseline security headers on every response. No CSP here: the site has
  // inline JSON-LD and would need nonces first.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'geolocation=(), microphone=(), payment=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
