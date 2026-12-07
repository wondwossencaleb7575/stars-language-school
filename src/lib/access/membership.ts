/**
 * Membership status as the student sees it, derived from a subscription row.
 * Mirrors the database rule: a membership grants access only while its status
 * is 'active' AND now is inside the paid period.
 */
import type { SubscriptionStatus } from '@/types/domain';

export type MembershipState = 'active' | 'scheduled' | 'expired' | 'cancelled' | 'suspended';

export interface MembershipLike {
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
}

export function membershipState(m: MembershipLike, now: Date): MembershipState {
  if (m.status === 'cancelled') return 'cancelled';
  if (m.status === 'suspended') return 'suspended';
  if (m.status === 'expired' || m.currentPeriodEnd <= now) return 'expired';
  if (m.currentPeriodStart > now) return 'scheduled';
  return 'active';
}

const DAY = 24 * 60 * 60 * 1000;

/** Whole days left (rounded up) while active; 0 otherwise. */
export function daysRemaining(m: MembershipLike, now: Date): number {
  if (membershipState(m, now) !== 'active') return 0;
  return Math.max(0, Math.ceil((m.currentPeriodEnd.getTime() - now.getTime()) / DAY));
}

/** The membership to feature on the dashboard: an active one first, else the most recent. */
export function primaryMembership<T extends MembershipLike>(list: readonly T[], now: Date): T | null {
  const active = list
    .filter((m) => membershipState(m, now) === 'active')
    .sort((a, b) => b.currentPeriodEnd.getTime() - a.currentPeriodEnd.getTime());
  if (active[0]) return active[0];
  const recent = [...list].sort((a, b) => b.currentPeriodEnd.getTime() - a.currentPeriodEnd.getTime());
  return recent[0] ?? null;
}
