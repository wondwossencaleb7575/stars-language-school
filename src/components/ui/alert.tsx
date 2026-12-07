import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';
import { AlertCircleIcon, AlertTriangleIcon, CheckCircleIcon, InfoIcon } from './icons';

type Tone = 'info' | 'success' | 'warning' | 'danger';

const styles: Record<Tone, { box: string; icon: ReactNode }> = {
  info: { box: 'border-info/25 bg-info-soft text-ink', icon: <InfoIcon className="size-5 text-info" /> },
  success: { box: 'border-success/25 bg-success-soft text-ink', icon: <CheckCircleIcon className="size-5 text-success" /> },
  warning: { box: 'border-warning/30 bg-warning-soft text-ink', icon: <AlertTriangleIcon className="size-5 text-warning" /> },
  danger: { box: 'border-danger/25 bg-danger-soft text-ink', icon: <AlertCircleIcon className="size-5 text-danger" /> },
};

/**
 * Inline message. Errors use role="alert" (announced at once); other tones use
 * role="status" (announced politely).
 */
export function Alert({
  tone = 'info',
  title,
  children,
  className,
  id,
}: {
  tone?: Tone;
  title?: ReactNode;
  children?: ReactNode;
  className?: string;
  id?: string;
}) {
  const s = styles[tone];
  return (
    <div
      id={id}
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-xl border px-4 py-3.5 text-sm leading-relaxed', s.box, className)}
    >
      <span className="mt-0.5 shrink-0">{s.icon}</span>
      <div className="flex min-w-0 flex-col gap-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className="text-ink-muted [&_a]:font-semibold [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-2">{children}</div> : null}
      </div>
    </div>
  );
}
