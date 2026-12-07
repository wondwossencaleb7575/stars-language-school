import { Suspense, type ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { DashboardNav } from '@/components/dashboard/dashboard-nav';
import { FlashNotice } from '@/components/layout/flash-notice';
import { Wordmark } from '@/components/layout/wordmark';
import { Avatar } from '@/components/ui/avatar';
import { CompassIcon, LogOutIcon } from '@/components/ui/icons';
import { SubmitButton } from '@/components/ui/submit-button';
import { signOutAction } from '@/server/actions/auth';
import { displayNameOf, getAvatarUrl, requireStudent } from '@/server/auth/session';

export const metadata: Metadata = { title: { default: 'My dashboard', template: '%s · My dashboard' } };

/**
 * Student area shell. The session is checked here AND in every page and
 * action (layouts are not re-run on every navigation, so they are never the
 * only check).
 */
export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const ctx = await requireStudent('/dashboard');
  const name = displayNameOf(ctx);
  const avatarUrl = await getAvatarUrl(ctx.profile.avatarPath);

  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-surface">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-surface-raised/90 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Wordmark />
          <div className="flex items-center gap-2">
            <Link href="/courses" className="hidden items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-ink-muted hover:bg-surface-sunken hover:text-ink sm:inline-flex">
              <CompassIcon className="size-4" />
              Browse courses
            </Link>
            <Link href="/dashboard/profile" className="flex items-center gap-2.5 rounded-full py-1 pr-1 pl-1 hover:bg-surface-sunken sm:pr-3">
              <Avatar name={name} src={avatarUrl} size="sm" />
              <span className="sr-only max-w-40 truncate text-sm font-semibold text-ink sm:not-sr-only">{name}</span>
            </Link>
          </div>
        </div>
        <nav aria-label="Dashboard" className="border-t border-line lg:hidden">
          <DashboardNav variant="tabs" />
        </nav>
      </header>

      <div className="flex flex-1">
        <aside className="hidden w-64 shrink-0 border-r border-line bg-surface-raised lg:block">
          <div className="sticky top-16 flex h-[calc(100dvh-4rem)] flex-col justify-between p-4">
            <nav aria-label="Dashboard">
              <DashboardNav variant="sidebar" />
            </nav>
            <div className="flex flex-col gap-2 border-t border-line pt-4">
              <Link href="/" className="rounded-lg px-3 py-2 text-sm font-medium text-ink-muted hover:bg-surface-sunken hover:text-ink">
                Back to website
              </Link>
              <form action={signOutAction}>
                <SubmitButton variant="ghost" pendingLabel="Signing out…" className="w-full justify-start px-3 text-ink-muted">
                  <LogOutIcon className="size-5" />
                  Sign out
                </SubmitButton>
              </form>
            </div>
          </div>
        </aside>
        <main id="main" className="min-w-0 flex-1">
          <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</div>
          <div className="border-t border-line px-4 py-6 sm:px-6 lg:hidden">
            <form action={signOutAction}>
              <SubmitButton variant="secondary" pendingLabel="Signing out…" className="w-full">
                <LogOutIcon className="size-4" />
                Sign out
              </SubmitButton>
            </form>
          </div>
        </main>
      </div>
      <Suspense fallback={null}>
        <FlashNotice />
      </Suspense>
    </div>
  );
}
