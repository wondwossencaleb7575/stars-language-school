/**
 * Domain vocabulary shared by the application. Each union mirrors a CHECK
 * constraint in supabase/migrations; tests/unit/foundation.test.ts fails if the
 * two drift apart. Generated row types live in src/types/database.ts
 * (`bash scripts/local-stack.sh types`, from the local database).
 */

export const STORED_ROLES = ['student', 'instructor', 'admin'] as const;
export type StoredRole = (typeof STORED_ROLES)[number];

export const ACCOUNT_STATUSES = ['active', 'suspended', 'deactivated'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const PUBLICATION_STATUSES = ['draft', 'published', 'archived'] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

export const SUBSCRIPTION_STATUSES = ['active', 'expired', 'cancelled', 'suspended'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export const ENROLLMENT_SOURCES = ['free', 'subscription', 'purchase', 'admin_grant'] as const;
export type EnrollmentSource = (typeof ENROLLMENT_SOURCES)[number];

export const ENROLLMENT_STATUSES = ['active', 'completed', 'suspended', 'revoked'] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

export const PAYMENT_PROVIDERS = ['chapa', 'telebirr', 'manual'] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export const PAYMENT_STATUSES = [
  'initiated',
  'pending',
  'under_review',
  'succeeded',
  'failed',
  'cancelled',
  'expired',
  'refunded',
  'partially_refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const VIDEO_STATUSES = ['pending_upload', 'processing', 'ready', 'error', 'deleted'] as const;
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

export const CONTACT_MESSAGE_STATUSES = ['new', 'read', 'archived'] as const;
export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUSES)[number];
