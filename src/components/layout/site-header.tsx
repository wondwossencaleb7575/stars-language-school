import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { SubmitButton } from '@/components/ui/submit-button';
import { LogOutIcon } from '@/components/ui/icons';
import { displayNameOf, getAvatarUrl, getStudentContext } from '@/server/auth/session';
import { signOutAction } from '@/server/actions/auth';
import { MobileNav } from './mobile-nav';
import { NavLink } from './nav-link';
import { PUBLIC_NAV } from './nav-items';
import { Wordmark } from './wordmark';

export async function SiteHeader() {
  const student = await getStudentContext();
  const avatarUrl = student ? await getAvatarUrl(student.profile.avatarPath) : null;
  const name = student ? displayNameOf(student) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-surface-raised/85 backdrop-blur-md supports-[backdrop-filter]:bg-surface-raised/75">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand"
      >
        Skip to content
      </a>
      <div className="page-container relative flex h-16 items-center justify-between gap-4 sm:h-18">
        <Wordmark />

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {PUBLIC_NAV.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-[0.9375rem] font-medium text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink"
              activeClassName="text-brand bg-brand-soft hover:bg-brand-soft hover:text-brand"
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {student ? (
            <Link
              href="/dashboard"
              className="hidden items-center gap-2.5 rounded-full py-1 pr-4 pl-1 text-sm font-semibold text-ink ring-1 ring-line transition-colors hover:bg-surface-sunken sm:inline-flex"
            >
              <Avatar name={name} src={avatarUrl} size="sm" />
              My dashboard
            </Link>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <ButtonLink href="/login" variant="ghost" size="sm">
                Sign in
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Create account
              </ButtonLink>
            </div>
          )}
          <MobileNav
            items={PUBLIC_NAV}
            footer={
              student ? (
                <>
                  <ButtonLink href="/dashboard">My dashboard</ButtonLink>
                  <form action={signOutAction}>
                    <SubmitButton variant="secondary" pendingLabel="Signing out" className="w-full">
                      <LogOutIcon className="size-4" /> Sign out
                    </SubmitButton>
                  </form>
                </>
              ) : (
                <>
                  <ButtonLink href="/register">Create account</ButtonLink>
                  <ButtonLink href="/login" variant="secondary">
                    Sign in
                  </ButtonLink>
                </>
              )
            }
          />
        </div>
      </div>
    </header>
  );
}
