import { brand } from '@/config/brand';

/**
 * Temporary foundation page. The public website (introduction, course discovery,
 * membership plans) is built in Phase 2 and replaces this file.
 */
export default function FoundationPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-4 px-6 py-16">
      <p className="text-sm font-medium tracking-wide text-ink-muted uppercase">Platform foundation</p>
      <h1 className="font-heading text-4xl font-semibold text-ink">{brand.organizationName}</h1>
      <p className="text-lg text-ink-muted">
        {brand.productName} is under construction. Public pages arrive in the next phase.
      </p>
    </main>
  );
}
