import type { NextConfig } from 'next';
import type { RemotePattern } from 'next/dist/shared/lib/image-config';
import { securityHeaders } from './src/lib/security/headers';

const isDev = process.env.NODE_ENV === 'development';
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

/** Course covers and instructor photos come from the public course-media bucket only. */
function storagePatterns(): RemotePattern[] {
  if (!supabaseUrl) return [];
  const url = new URL(supabaseUrl);
  return [
    {
      protocol: url.protocol.replace(':', '') as 'http' | 'https',
      hostname: url.hostname,
      port: url.port,
      pathname: '/storage/v1/object/public/course-media/**',
    },
  ];
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  images: {
    qualities: [75],
    remotePatterns: storagePatterns(),
    // The local Supabase stack runs on localhost; never allowed outside development.
    dangerouslyAllowLocalIP: isDev,
  },
  experimental: {
    // Profile pictures are capped at 2 MB by the avatars bucket; leave room for form overhead.
    serverActions: { bodySizeLimit: '3mb' },
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders({
          isDev,
          supabaseUrl,
          streamCustomerCode: process.env.NEXT_PUBLIC_CLOUDFLARE_STREAM_CUSTOMER_CODE,
        }),
      },
    ];
  },
};

export default nextConfig;
