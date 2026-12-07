'use server';
/**
 * Authentication Server Actions. Each one: validates input (zod), applies rate
 * limits, calls Supabase Auth from the server (the session lives in HttpOnly
 * cookies), and answers with plain messages that never reveal whether an email
 * address has an account (no account enumeration).
 */
import { redirect } from 'next/navigation';
import { LEGAL_VERSION } from '@/config/legal';
import { getPublicEnv } from '@/lib/env/public';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeRedirectPath } from '@/lib/validation/common';
import { emailOnlySchema, newPasswordSchema, registerSchema, signInSchema } from '@/lib/validation/auth';
import { clientIp, consumeAll } from '@/server/security/rate-limit';
import { fieldErrorsFrom, text, type FormState } from './form-state';

const TOO_MANY = 'Too many attempts. Please wait a few minutes and try again.';
const GENERIC = 'Something went wrong on our side. Please try again in a moment.';

function siteUrl(path: string): string {
  return new URL(path, getPublicEnv().NEXT_PUBLIC_SITE_URL).toString();
}

// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------
export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { fullName: text(formData, 'fullName'), email: text(formData, 'email') };
  const parsed = registerSchema.safeParse({
    ...values,
    password: text(formData, 'password'),
    confirmPassword: text(formData, 'confirmPassword'),
    acceptTerms: text(formData, 'acceptTerms'),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const { fullName, email, password } = parsed.data;
  const next = safeRedirectPath(text(formData, 'next'), '/dashboard?welcome=1');

  if (!(await consumeAll([['registerPerIp', await clientIp()]]))) {
    return { status: 'error', message: TOO_MANY, values };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: siteUrl(`/auth/confirm?next=${encodeURIComponent(next)}`),
      // Only these two values are read by the database (private.handle_new_user);
      // roles are never taken from sign-up data.
      data: { full_name: fullName, terms_version: LEGAL_VERSION },
    },
  });

  if (error) {
    switch (error.code) {
      case 'weak_password':
        return {
          status: 'error',
          message: 'Please choose a stronger password.',
          fieldErrors: { password: 'This password is too easy to guess or has appeared in a data breach. Choose another.' },
          values,
        };
      case 'email_address_invalid':
        return { status: 'error', fieldErrors: { email: 'This email address cannot be used. Check it and try again.' }, values };
      case 'over_request_rate_limit':
      case 'over_email_send_rate_limit':
        return { status: 'error', message: TOO_MANY, values };
      case 'signup_disabled':
        return { status: 'error', message: 'New registrations are paused at the moment. Please try again later.', values };
      case 'user_already_exists':
      case 'email_exists':
        // Only reachable if email confirmation is switched off. Same neutral answer.
        break;
      default:
        console.error(`[auth] sign-up failed (${error.code ?? error.name})`);
        return { status: 'error', message: GENERIC, values };
    }
  }

  // Email confirmation switched off in this project: the account is already signed in.
  if (data?.session) redirect(next);

  // Same answer whether the address is new or already registered: Supabase does not
  // create a second account, and an existing owner can sign in or reset the password.
  return { status: 'success', values: { email } };
}

// ---------------------------------------------------------------------------
// Sign in / sign out
// ---------------------------------------------------------------------------
export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: text(formData, 'email') };
  const next = safeRedirectPath(text(formData, 'next'), '/dashboard');
  const parsed = signInSchema.safeParse({ email: values.email, password: text(formData, 'password') });
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: fieldErrorsFrom(parsed.error.issues), values };
  }
  const { email, password } = parsed.data;

  if (!(await consumeAll([['signInPerIp', await clientIp()], ['signInPerEmail', email]]))) {
    return { status: 'error', message: TOO_MANY, values };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    switch (error.code) {
      case 'invalid_credentials':
        return { status: 'error', message: 'The email address or password is incorrect.', values };
      case 'email_not_confirmed':
        return {
          status: 'error',
          message: 'Please confirm your email address first. Use the link we emailed you, or ask for a new one below.',
          fieldErrors: { unconfirmed: 'true' },
          values,
        };
      case 'user_banned':
        return {
          status: 'error',
          message: 'This account is suspended. Please contact Stars Language School for help.',
          values,
        };
      case 'over_request_rate_limit':
        return { status: 'error', message: TOO_MANY, values };
      default:
        console.error(`[auth] sign-in failed (${error.code ?? error.name})`);
        return { status: 'error', message: GENERIC, values };
    }
  }
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  // Revokes this session's refresh token and clears the cookies.
  await supabase.auth.signOut({ scope: 'local' });
  redirect('/?notice=signed-out');
}

// ---------------------------------------------------------------------------
// Confirmation email (resend)
// ---------------------------------------------------------------------------
export async function resendConfirmationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailOnlySchema.safeParse({ email: text(formData, 'email') });
  if (!parsed.success) {
    return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error.issues), values: { email: text(formData, 'email') } };
  }
  const { email } = parsed.data;
  if (await consumeAll([['resendPerEmail', email], ['recoveryPerIp', await clientIp()]])) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: siteUrl('/auth/confirm?next=/dashboard') },
    });
    if (error && error.code !== 'over_email_send_rate_limit' && error.code !== 'over_request_rate_limit') {
      console.error(`[auth] resend failed (${error.code ?? error.name})`);
    }
  }
  // Neutral on purpose (no account enumeration, limits not revealed).
  return {
    status: 'success',
    message:
      'If that address has an account waiting for confirmation, a new link is on its way. It can take a few minutes, and you can ask again after one minute.',
    values: { email },
  };
}

// ---------------------------------------------------------------------------
// Password recovery
// ---------------------------------------------------------------------------
export async function requestPasswordResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailOnlySchema.safeParse({ email: text(formData, 'email') });
  if (!parsed.success) {
    return { status: 'error', fieldErrors: fieldErrorsFrom(parsed.error.issues), values: { email: text(formData, 'email') } };
  }
  const { email } = parsed.data;
  if (await consumeAll([['recoveryPerIp', await clientIp()], ['recoveryPerEmail', email]])) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: siteUrl('/auth/confirm?next=/reset-password'),
    });
    if (error && error.code !== 'over_email_send_rate_limit' && error.code !== 'over_request_rate_limit') {
      console.error(`[auth] recovery request failed (${error.code ?? error.name})`);
    }
  }
  return { status: 'success', values: { email } };
}

/** Sets a new password from the recovery link's session (the /reset-password page). */
export async function resetPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse({
    password: text(formData, 'password'),
    confirmPassword: text(formData, 'confirmPassword'),
  });
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  }
  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return { status: 'error', message: 'This reset link has expired. Please ask for a new one.', fieldErrors: { expired: 'true' } };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === 'same_password') {
      return { status: 'error', fieldErrors: { password: 'Choose a password different from your current one.' } };
    }
    if (error.code === 'weak_password') {
      return { status: 'error', fieldErrors: { password: 'This password is too easy to guess. Choose another.' } };
    }
    console.error(`[auth] password reset failed (${error.code ?? error.name})`);
    return { status: 'error', message: GENERIC };
  }
  // Anyone else holding an old session (for example on a lost phone) is signed out.
  await supabase.auth.signOut({ scope: 'others' });
  redirect('/dashboard?notice=password-updated');
}
