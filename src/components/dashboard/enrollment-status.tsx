import type { MyEnrollment } from '@/server/db/student';
import { Badge } from '@/components/ui/badge';

/** What an enrollment means for the student right now. */
export function enrollmentLabel(e: Pick<MyEnrollment, 'status' | 'hasAccess'>): { label: string; tone: 'success' | 'neutral' | 'warning' | 'brand' } {
  if (e.status === 'suspended' || e.status === 'revoked') return { label: 'Paused', tone: 'warning' };
  if (e.status === 'completed') return { label: e.hasAccess ? 'Completed' : 'Completed · access ended', tone: 'brand' };
  return e.hasAccess ? { label: 'In progress', tone: 'success' } : { label: 'Access ended', tone: 'neutral' };
}

export function EnrollmentBadge({ enrollment, className }: { enrollment: Pick<MyEnrollment, 'status' | 'hasAccess'>; className?: string }) {
  const { label, tone } = enrollmentLabel(enrollment);
  return (
    <Badge tone={tone} className={className}>
      {label}
    </Badge>
  );
}
