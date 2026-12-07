import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

/** Explains what will appear here and offers the next step. */
export function EmptyState({
  icon,
  title,
  children,
  action,
  className,
}: {
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-surface-raised px-6 py-12 text-center',
        className,
      )}
    >
      {icon ? (
        <span className="flex size-12 items-center justify-center rounded-full bg-brand-soft text-2xl text-brand">{icon}</span>
      ) : null}
      <h3 className="font-heading text-lg text-ink">{title}</h3>
      {children ? <div className="max-w-md text-sm leading-relaxed text-ink-muted">{children}</div> : null}
      {action ? <div className="mt-2 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  );
}
