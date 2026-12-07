'use server';
/**
 * Student account actions: profile details, profile picture, password, and
 * signing out of every device. Each re-checks the session on the server and
 * writes with the student's own session, so Row Level Security and the column
 * grants decide what may change (never the service key).
 */
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { changePasswordSchema, profileSchema } from '@/lib/validation/auth';
import { sniffImageType } from '@/lib/validation/image';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getStudentContext, type StudentContext } from '@/server/auth/session';
import { consume } from '@/server/security/rate-limit';
import { fieldErrorsFrom, text, type FormState } from './form-state';

const GENERIC = 'Something went wrong on our side. Please try again in a moment.';
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

async function activeStudent(): Promise<StudentContext> {
  const ctx = await getStudentContext();
  if (!ctx) redirect('/login?next=/dashboard/profile');
  if (ctx.profile.accountStatus !== 'active') redirect('/account-unavailable');
  return ctx;
}

// ---------------------------------------------------------------------------
// Profile details
// ---------------------------------------------------------------------------
export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await activeStudent();
  const values = { fullName: text(formData, 'fullName'), displayName: text(formData, 'displayName'), phone: text(formData, 'phone') };
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from('profiles')
    .update({ full_name: parsed.data.fullName, display_name: parsed.data.displayName, phone: parsed.data.phone })
    .eq('id', ctx.userId);
  if (error) {
    console.error(`[profile] update failed (${error.code ?? 'unknown'})`);
    return { status: 'error', message: GENERIC, values };
  }
  revalidatePath('/dashboard', 'layout');
  return { status: 'success', message: 'Your profile has been saved.', values };
}

// ---------------------------------------------------------------------------
// Profile picture
// ---------------------------------------------------------------------------
export async function uploadAvatarAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await activeStudent();
  const file = formData.get('avatar');
  if (!(file instanceof File) || file.size === 0) {
    return { status: 'error', fieldErrors: { avatar: 'Choose a picture to upload.' } };
  }
  if (file.size > AVATAR_MAX_BYTES) {
    return { status: 'error', fieldErrors: { avatar: 'The picture is larger than 2 MB. Choose a smaller one.' } };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImageType(bytes);
  if (!type) return { status: 'error', fieldErrors: { avatar: 'Use a JPEG, PNG or WebP picture.' } };
  if (!(await consume('avatarPerUser', ctx.userId))) {
    return { status: 'error', message: 'You have changed your picture several times already. Please try again later.' };
  }

  const supabase = await createSupabaseServerClient();
  // A new name every time: old signed URLs and caches never show the wrong picture.
  const path = `${ctx.userId}/${randomUUID()}.${type.ext}`;
  const upload = await supabase.storage.from('avatars').upload(path, bytes, { contentType: type.mime, upsert: false });
  if (upload.error) {
    console.error(`[avatar] upload failed (${upload.error.name})`);
    return { status: 'error', message: 'Your picture could not be uploaded. Please try again.' };
  }
  const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', ctx.userId);
  if (error) {
    await supabase.storage.from('avatars').remove([path]);
    console.error(`[avatar] profile update failed (${error.code ?? 'unknown'})`);
    return { status: 'error', message: GENERIC };
  }
  const old = ctx.profile.avatarPath;
  if (old && old !== path && old.startsWith(`${ctx.userId}/`)) await supabase.storage.from('avatars').remove([old]);
  revalidatePath('/dashboard', 'layout');
  return { status: 'success', message: 'Your profile picture has been updated.' };
}

export async function removeAvatarAction(): Promise<FormState> {
  const ctx = await activeStudent();
  const old = ctx.profile.avatarPath;
  if (!old) return { status: 'success' };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from('profiles').update({ avatar_path: null }).eq('id', ctx.userId);
  if (error) return { status: 'error', message: GENERIC };
  if (old.startsWith(`${ctx.userId}/`)) await supabase.storage.from('avatars').remove([old]);
  revalidatePath('/dashboard', 'layout');
  return { status: 'success', message: 'Your profile picture has been removed.' };
}

// ---------------------------------------------------------------------------
// Password
// ---------------------------------------------------------------------------
export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await activeStudent();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: text(formData, 'currentPassword'),
    password: text(formData, 'password'),
    confirmPassword: text(formData, 'confirmPassword'),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }
  if (!(await consume('passwordChangePerUser', ctx.userId))) {
    return { status: 'error', message: 'Too many attempts. Please wait a few minutes and try again.' };
  }

  // Check the current password with a separate, cookie-less client so the
  // student's own session is untouched, then end that check session at once.
  const checker = createSupabasePublicClient();
  const check = await checker.auth.signInWithPassword({ email: ctx.email, password: parsed.data.currentPassword });
  if (check.error) {
    return { status: 'error', fieldErrors: { currentPassword: 'Your current password is not correct.' } };
  }
  await checker.auth.signOut({ scope: 'local' });

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === 'weak_password') return { status: 'error', fieldErrors: { password: 'This password is too easy to guess. Choose another.' } };
    if (error.code === 'same_password') return { status: 'error', fieldErrors: { password: 'Choose a password different from your current one.' } };
    console.error(`[password] change failed (${error.code ?? error.name})`);
    return { status: 'error', message: GENERIC };
  }
  await supabase.auth.signOut({ scope: 'others' });
  return { status: 'success', message: 'Your password has been changed. Other devices have been signed out.' };
}

/** Ends every session of this account, on all devices. */
export async function signOutEverywhereAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: 'global' });
  redirect('/?notice=signed-out');
}
