import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';
import { FileTextIcon } from './icons';

/**
 * A clearly-marked gap where Stars Language School's own content belongs.
 * Shown only while the platform setting "site.show_content_placeholders" is
 * true (before launch); otherwise the section is hidden. Never invented copy.
 */
export function PendingContent({ label, children, className }: { label: string; children?: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-xl border border-dashed border-line-strong bg-surface-sunken/60 px-4 py-4 text-sm text-ink-muted',
        className,
      )}
    >
      <FileTextIcon className="mt-0.5 size-5 shrink-0 text-ink-subtle" />
      <div>
        <p className="font-semibold text-ink">Content to be supplied by Stars Language School: {label}</p>
        {children ? <p className="mt-1">{children}</p> : null}
      </div>
    </div>
  );
}
