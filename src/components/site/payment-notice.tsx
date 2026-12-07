import { InfoIcon } from '@/components/ui/icons';

/** Said wherever a plan or a paid course is offered, until online payment ships (Phase 4). */
export function PaymentNotice({ className }: { className?: string }) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl border border-info/25 bg-info-soft px-5 py-4 text-sm leading-relaxed ${className ?? ''}`} role="note">
      <InfoIcon className="mt-0.5 size-5 shrink-0 text-info" />
      <div>
        <p className="font-semibold text-ink">Online payment is not available yet</p>
        <p className="text-ink-muted">
          Paying for a membership on the website arrives in an upcoming update. Nothing is charged here. To join a plan
          now, contact the school and an administrator can activate your membership.
        </p>
      </div>
    </div>
  );
}
