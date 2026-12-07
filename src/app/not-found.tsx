import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { CompassIcon } from '@/components/ui/icons';
import { Wordmark } from '@/components/layout/wordmark';

export default function NotFound() {
  return (
    <div className="bg-hero flex min-h-dvh flex-col">
      <div className="page-container flex h-16 items-center">
        <Wordmark />
      </div>
      <main id="main" className="page-container flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-brand-soft text-brand">
          <CompassIcon className="size-7" />
        </span>
        <p className="text-sm font-semibold tracking-wide text-brand uppercase">Error 404</p>
        <h1 className="text-4xl text-ink">Page not found</h1>
        <p className="max-w-md text-ink-muted">The page you are looking for does not exist or has moved.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/">Go to the home page</ButtonLink>
          <ButtonLink href="/courses" variant="secondary">
            Browse courses
          </ButtonLink>
        </div>
        <p className="mt-4 text-sm text-ink-muted">
          Need help? <Link href="/contact" className="font-semibold text-brand hover:underline">Contact us</Link>
        </p>
      </main>
    </div>
  );
}
