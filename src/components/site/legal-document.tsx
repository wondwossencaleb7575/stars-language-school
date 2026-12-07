import type { ReactNode } from 'react';
import { LEGAL_LAST_UPDATED, LEGAL_STATUS, LEGAL_VERSION } from '@/config/legal';
import { AlertTriangleIcon } from '@/components/ui/icons';

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** Long-form legal page with a table of contents and the version a student accepts. */
export function LegalDocument({ title, intro, sections }: { title: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <div className="page-container grid grid-cols-1 gap-10 py-12 lg:grid-cols-[240px_1fr]">
      <nav aria-label="On this page" className="hidden lg:block">
        <div className="sticky top-24 flex flex-col gap-2 text-sm">
          <p className="font-semibold text-ink">On this page</p>
          <ol className="flex flex-col gap-1.5 text-ink-muted">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="hover:text-brand">
                  {i + 1}. {s.title}
                </a>
              </li>
            ))}
          </ol>
        </div>
      </nav>
      <article className="flex min-w-0 flex-col gap-8">
        <header className="flex flex-col gap-3">
          <h1 className="text-4xl text-ink">{title}</h1>
          <p className="text-sm text-ink-muted">
            Version {LEGAL_VERSION} · Last updated {LEGAL_LAST_UPDATED}
          </p>
          {LEGAL_STATUS === 'draft' ? (
            <div role="note" className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-sm">
              <AlertTriangleIcon className="mt-0.5 size-5 shrink-0 text-warning" />
              <p className="text-ink">
                <strong>Draft pending review.</strong> This text describes how the platform works today and has not yet
                been approved by the school&rsquo;s legal review. Points marked &ldquo;to be confirmed&rdquo; will be
                completed before launch.
              </p>
            </div>
          ) : null}
          <div className="reading text-ink-muted">{intro}</div>
        </header>
        {sections.map((s, i) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="reading flex flex-col gap-3">
            <h2 id={`${s.id}-title`} className="text-2xl text-ink">
              {i + 1}. {s.title}
            </h2>
            {s.body}
          </section>
        ))}
      </article>
    </div>
  );
}

export function ToBeConfirmed({ children }: { children: ReactNode }) {
  return (
    <span className="rounded bg-warning-soft px-1.5 py-0.5 text-sm font-medium text-warning">To be confirmed: {children}</span>
  );
}
