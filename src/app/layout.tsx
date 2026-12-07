import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { brand } from '@/config/brand';
import { fraunces, inter } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL) : undefined,
  title: {
    default: brand.organizationName,
    template: `%s · ${brand.organizationName}`,
  },
  description: `${brand.organizationName}: courses, membership and online learning.`,
  applicationName: brand.productName,
  // Kept out of search engines until launch is approved (Phase 6): staging must never be indexed.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang={brand.defaultLocale} className={`${inter.variable} ${fraunces.variable}`}>
      <body className="flex min-h-dvh flex-col antialiased">{children}</body>
    </html>
  );
}
