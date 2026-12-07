'use client';

import { useActionState } from 'react';
import { registerAction } from '@/server/actions/auth';
import { initialFormState } from '@/server/actions/form-state';
import { Alert } from '@/components/ui/alert';
import { Checkbox, Field, Input } from '@/components/ui/field';
import { MailIcon } from '@/components/ui/icons';
import { PasswordInput } from '@/components/ui/password-input';
import { SubmitButton } from '@/components/ui/submit-button';
import { ResendConfirmationForm } from './resend-confirmation-form';

export function RegisterForm({ next }: { next: string | null }) {
  const [state, formAction] = useActionState(registerAction, initialFormState);

  if (state.status === 'success') {
    const email = state.values?.email ?? '';
    return (
      <div className="flex flex-col gap-6" role="status">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
          <MailIcon className="size-7" />
        </span>
        <div className="flex flex-col gap-2">
          <h2 className="text-3xl text-ink">Check your email</h2>
          <p className="text-ink-muted">
            If <strong className="text-ink">{email}</strong> is new to the platform, a confirmation link is on its way.
            Open it to activate your account.
          </p>
          <p className="text-sm text-ink-muted">
            Already have an account with this address? You can <a href="/login" className="font-semibold text-brand underline">sign in</a> or{' '}
            <a href="/forgot-password" className="font-semibold text-brand underline">reset your password</a>.
          </p>
        </div>
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-raised p-5">
          <p className="text-sm font-semibold text-ink">No email after a few minutes?</p>
          <p className="text-sm text-ink-muted">Check your spam folder, then ask for a new link.</p>
          <ResendConfirmationForm email={email} />
        </div>
      </div>
    );
  }

  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};
  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field id="register-name" label="Full name" error={e.fullName}>
        {(c) => <Input {...c} name="fullName" autoComplete="name" defaultValue={v.fullName} required maxLength={120} autoFocus />}
      </Field>
      <Field id="register-email" label="Email address" error={e.email} hint="We send a confirmation link to this address.">
        {(c) => <Input {...c} name="email" type="email" autoComplete="email" inputMode="email" defaultValue={v.email} required />}
      </Field>
      <Field id="register-password" label="Password" error={e.password} hint="At least 10 characters. A short phrase is easy to remember.">
        {(c) => <PasswordInput {...c} name="password" autoComplete="new-password" required minLength={10} maxLength={128} />}
      </Field>
      <Field id="register-confirm" label="Confirm password" error={e.confirmPassword}>
        {(c) => <PasswordInput {...c} name="confirmPassword" autoComplete="new-password" required />}
      </Field>
      <Checkbox
        id="register-terms"
        name="acceptTerms"
        required
        error={e.acceptTerms}
        label={
          <>
            I accept the{' '}
            <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-2">
              Terms and Conditions
            </a>{' '}
            and the{' '}
            <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand underline underline-offset-2">
              Privacy Policy
            </a>
            <span className="sr-only"> (open in a new tab)</span>.
          </>
        }
      />
      <SubmitButton pendingLabel="Creating your account…" size="lg" className="w-full">
        Create account
      </SubmitButton>
    </form>
  );
}
