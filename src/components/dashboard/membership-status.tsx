import type { MembershipState } from '@/lib/access/membership';
import { Badge, type BadgeTone } from '@/components/ui/badge';

const labels: Record<MembershipState, { label: string; tone: BadgeTone }> = {
  active: { label: 'Active', tone: 'success' },
  scheduled: { label: 'Starts soon', tone: 'info' },
  expired: { label: 'Expired', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  suspended: { label: 'Suspended', tone: 'warning' },
};

export function MembershipStatusBadge({ state }: { state: MembershipState }) {
  const l = labels[state];
  return <Badge tone={l.tone}>{l.label}</Badge>;
}
