import type { Metadata } from 'next';
import { FaqList } from '@/components/site/faq-list';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HelpIcon } from '@/components/ui/icons';
import { PageHeader } from '@/components/ui/section';
import { listFaqItems, type FaqItem } from '@/server/db/site';

export const metadata: Metadata = {
  title: 'Frequently asked questions',
  description: 'Answers about accounts, courses, memberships and the learning platform.',
};

export default async function FaqPage() {
  const items = await listFaqItems();
  const groups = new Map<string, FaqItem[]>();
  for (const item of items) {
    const key = item.category ?? 'General';
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return (
    <>
      <PageHeader eyebrow="Help" title="Frequently asked questions" description="Answers to common questions about using the platform." />
      <div className="page-container flex flex-col gap-12 py-12">
        {items.length === 0 ? (
          <EmptyState icon={<HelpIcon className="size-6" />} title="No questions yet" action={<ButtonLink href="/contact">Contact us</ButtonLink>}>
            Answers will appear here soon. In the meantime, send the school your question.
          </EmptyState>
        ) : (
          [...groups.entries()].map(([group, list]) => (
            <section key={group} aria-labelledby={`faq-${group}`} className="mx-auto flex w-full max-w-3xl flex-col gap-4">
              {groups.size > 1 ? (
                <h2 id={`faq-${group}`} className="text-2xl text-ink">
                  {group}
                </h2>
              ) : (
                <h2 id={`faq-${group}`} className="sr-only">
                  {group}
                </h2>
              )}
              <FaqList items={list} />
            </section>
          ))
        )}
        <div className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 rounded-2xl border border-line bg-brand-soft/60 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-heading text-lg font-semibold text-ink">Still have a question?</p>
            <p className="text-sm text-ink-muted">Send it to the school and you will get an answer by email.</p>
          </div>
          <ButtonLink href="/contact">Contact us</ButtonLink>
        </div>
      </div>
    </>
  );
}
