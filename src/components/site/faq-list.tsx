import type { FaqItem } from '@/server/db/site';
import { ChevronDownIcon } from '@/components/ui/icons';
import { TextBlocks } from '@/components/ui/text-blocks';

/** Native disclosure widgets: keyboard and screen-reader friendly with no script. */
export function FaqList({ items }: { items: FaqItem[] }) {
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-soft">
      {items.map((item) => (
        <details key={item.id} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-ink transition-colors hover:bg-surface-sunken/60 sm:px-6 [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <ChevronDownIcon className="size-5 shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <TextBlocks text={item.answer} className="flex flex-col gap-3 px-5 pb-5 leading-relaxed text-ink-muted sm:px-6" />
        </details>
      ))}
    </div>
  );
}
