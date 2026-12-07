import { Suspense, type ReactNode } from 'react';
import { FlashNotice } from '@/components/layout/flash-notice';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
      <Suspense fallback={null}>
        <FlashNotice />
      </Suspense>
    </>
  );
}
