/**
 * Public URLs for the "course-media" bucket (course covers, instructor photos),
 * which is public by design. Profile pictures live in the PRIVATE "avatars"
 * bucket and are only ever served through short-lived signed URLs.
 */
import { getPublicEnv } from '@/lib/env/public';

const SAFE_PATH = /^[A-Za-z0-9][A-Za-z0-9/_.-]{0,299}$/;

export function isSafeStoragePath(path: string): boolean {
  return SAFE_PATH.test(path) && !path.includes('..') && !path.includes('//');
}

export function publicMediaUrl(path: string | null | undefined): string | null {
  if (!path || !isSafeStoragePath(path)) return null;
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  return `${getPublicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/course-media/${encoded}`;
}
