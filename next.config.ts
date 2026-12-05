import type { NextConfig } from 'next';
import { securityHeaders } from './src/lib/security/headers';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders({
          isDev: process.env.NODE_ENV === 'development',
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
          streamCustomerCode: process.env.NEXT_PUBLIC_CLOUDFLARE_STREAM_CUSTOMER_CODE,
        }),
      },
    ];
  },
};

export default nextConfig;
