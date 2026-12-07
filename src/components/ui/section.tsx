import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export function SectionHeader({
  eyebrow,
  title,
  description,
  align = 'left',
  action,
  id,
  as: Heading = 'h2',
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  align?: 'left' | 'center';
  action?: ReactNode;
  id?: string;
  as?: 'h1' | 'h2';
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-4',
        align === 'center' ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between',
      )}
    >
      <div className={cn('flex max-w-2xl flex-col gap-3', align === 'center' && 'items-center')}>
        {eyebrow ? (
          <p className="text-sm font-semibold tracking-wide text-brand uppercase">{eyebrow}</p>
        ) : null}
        <Heading id={id} className="text-3xl text-ink sm:text-4xl">
          {title}
        </Heading>
        {description ? <p className="text-lg leading-relaxed text-ink-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="bg-hero border-b border-line">
      <div className="page-container flex flex-col gap-4 py-12 sm:py-16">
        {eyebrow ? <p className="text-sm font-semibold tracking-wide text-brand uppercase">{eyebrow}</p> : null}
        <h1 className="max-w-3xl text-4xl text-ink sm:text-5xl">{title}</h1>
        {description ? <p className="max-w-2xl text-lg leading-relaxed text-ink-muted">{description}</p> : null}
        {children}
      </div>
    </header>
  );
}
