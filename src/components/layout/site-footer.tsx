import Link from 'next/link';
import { brand } from '@/config/brand';
import { getSiteSettings } from '@/server/db/site';
import { MailIcon, MapPinIcon, PhoneIcon } from '@/components/ui/icons';
import { Wordmark } from './wordmark';

const columns = [
  {
    title: 'Learn',
    links: [
      { href: '/courses', label: 'All courses' },
      { href: '/membership', label: 'Membership plans' },
      { href: '/instructors', label: 'Instructors' },
    ],
  },
  {
    title: 'School',
    links: [
      { href: '/about', label: 'About us' },
      { href: '/faq', label: 'FAQ' },
      { href: '/contact', label: 'Contact' },
    ],
  },
  {
    title: 'Account',
    links: [
      { href: '/register', label: 'Create account' },
      { href: '/login', label: 'Sign in' },
      { href: '/dashboard', label: 'My dashboard' },
    ],
  },
];

export async function SiteFooter() {
  const site = await getSiteSettings();
  const year = new Date().getFullYear();
  const { email, phone, address } = site.contact;

  return (
    <footer className="mt-auto border-t border-line bg-surface-raised">
      <div className="page-container grid grid-cols-1 gap-10 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="flex flex-col gap-4">
          <Wordmark />
          {email || phone || address ? (
            <ul className="flex flex-col gap-2 text-sm text-ink-muted">
              {email ? (
                <li className="flex items-center gap-2">
                  <MailIcon className="size-4 shrink-0" />
                  <a href={`mailto:${email}`} className="hover:text-ink hover:underline">
                    {email}
                  </a>
                </li>
              ) : null}
              {phone ? (
                <li className="flex items-center gap-2">
                  <PhoneIcon className="size-4 shrink-0" />
                  <a href={`tel:${phone.replace(/[^+0-9]/g, '')}`} className="hover:text-ink hover:underline">
                    {phone}
                  </a>
                </li>
              ) : null}
              {address ? (
                <li className="flex items-start gap-2">
                  <MapPinIcon className="mt-0.5 size-4 shrink-0" />
                  <span>{address}</span>
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="max-w-xs text-sm text-ink-muted">
              Questions? <Link href="/contact" className="font-semibold text-brand hover:underline">Send us a message</Link>.
            </p>
          )}
          {site.socialLinks.length > 0 ? (
            <ul className="flex flex-wrap gap-2" aria-label="Social media">
              {site.socialLinks.map((s) => (
                <li key={s.url}>
                  <a
                    href={s.url}
                    rel="noopener noreferrer"
                    target="_blank"
                    className="inline-flex min-h-10 items-center rounded-full border border-line px-3 text-sm font-medium text-ink-muted hover:border-brand/40 hover:text-brand"
                  >
                    {s.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="font-sans text-sm font-semibold tracking-wide text-ink uppercase">{col.title}</h2>
            <ul className="mt-4 flex flex-col gap-1">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="inline-flex min-h-9 items-center text-[0.9375rem] text-ink-muted hover:text-brand">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="page-container flex flex-col gap-3 py-6 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {site.organizationName}. All rights reserved.
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li>
              <Link href="/privacy" className="hover:text-ink hover:underline">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href="/terms" className="hover:text-ink hover:underline">
                Terms and Conditions
              </Link>
            </li>
            {brand.developerCredit.showInFooter ? <li>Developed by {brand.developerCredit.name}</li> : null}
          </ul>
        </div>
      </div>
    </footer>
  );
}
