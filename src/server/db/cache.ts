/**
 * Caching policy for PUBLIC data only (same for every visitor, read with the
 * anonymous client). Catalog changes appear within this many seconds; Phase 3
 * admin actions also call revalidateTag() so edits show immediately.
 * Anything user-specific is never cached.
 */
export const PUBLIC_REVALIDATE_SECONDS = 60;

export const CACHE_TAGS = {
  catalog: 'catalog',
  plans: 'plans',
  site: 'site',
} as const;
