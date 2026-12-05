import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { brand } from '@/config/brand';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: brand.productName,
    template: `%s · ${brand.organizationName}`,
  },
  applicationName: brand.productName,
  // Foundation build: keep search engines out until the public website (Phase 2) is approved.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang={brand.defaultLocale}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
