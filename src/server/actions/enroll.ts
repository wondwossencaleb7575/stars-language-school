'use server';
/**
 * Enrollment. The only way a student creates an enrollment is the database
 * function public.enroll_in_course, which re-checks everything (signed in,
 * account active, course published, free or covered by an active membership)
 * and is safe against double submits. Paid individual purchases are Phase 4.
 */
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { slugSchema, uuidSchema } from '@/lib/validation/common';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getStudentContext } from '@/server/auth/session';
import { consume } from '@/server/security/rate-limit';
import { text, type FormState } from './form-state';

const inputSchema = z.object({ courseId: uuidSchema, courseSlug: slugSchema });

const MESSAGES: Record<string, string> = {
  account_inactive: 'Your account is not active, so you cannot enroll right now. Please contact the school.',
  course_not_found: 'This course is no longer available.',
  not_eligible: 'Your current membership does not include this course.',
  enrollment_blocked: 'Your access to this course has been paused. Please contact the school.',
};

export async function enrollAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = inputSchema.safeParse({ courseId: text(formData, 'courseId'), courseSlug: text(formData, 'courseSlug') });
  if (!parsed.success) return { status: 'error', message: 'This course could not be found.' };
  const { courseId, courseSlug } = parsed.data;

  const ctx = await getStudentContext();
  if (!ctx) redirect(`/login?next=${encodeURIComponent(`/courses/${courseSlug}`)}`);

  if (!(await consume('enrollPerUser', ctx.userId))) {
    return { status: 'error', message: 'Too many attempts. Please wait a few minutes and try again.' };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('enroll_in_course', { p_course_id: courseId });
  if (error) {
    const known = MESSAGES[error.message];
    if (!known) console.error(`[enroll] failed (${error.code ?? 'unknown'})`);
    return { status: 'error', message: known ?? 'We could not enroll you just now. Please try again in a moment.' };
  }
  redirect(`/dashboard/courses/${courseSlug}?notice=enrolled`);
}
