'use server';
/**
 * Contact form. Messages are stored for the school's administrators (Phase 3
 * inbox). Visitors cannot read or write the table through the API, so the
 * server inserts with the secret key after validation, a rate limit and a
 * honeypot field. No email is sent from here yet (transactional email for
 * notifications is decided in Phase 3).
 */
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { contactSchema } from '@/lib/validation/auth';
import { getCurrentUser } from '@/server/auth/session';
import { clientIp, consume } from '@/server/security/rate-limit';
import { fieldErrorsFrom, text, type FormState } from './form-state';

export async function contactAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    name: text(formData, 'name'),
    email: text(formData, 'email'),
    subject: text(formData, 'subject'),
    message: text(formData, 'message'),
  };
  // Honeypot: a field hidden from people. Bots that fill it get a normal-looking answer.
  if (text(formData, 'website') !== '') return { status: 'success' };

  const parsed = contactSchema.safeParse(values);
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  if (!(await consume('contactPerIp', await clientIp()))) {
    return { status: 'error', message: 'You have sent several messages already. Please try again later.', values };
  }

  const user = await getCurrentUser();
  const { error } = await createSupabaseAdminClient()
    .from('contact_messages')
    .insert({
      user_id: user?.id ?? null,
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
    });
  if (error) {
    console.error(`[contact] insert failed (${error.code ?? 'unknown'})`);
    return { status: 'error', message: 'Your message could not be sent. Please try again in a moment.', values };
  }
  return { status: 'success' };
}
