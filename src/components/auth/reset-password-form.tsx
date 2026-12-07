'use client';

import { useActionState } from 'react';
import { resetPasswordAction } from '@/server/actions/auth';
import { initialFormState } from '@/server/actions/form-state';
import { Alert } from '@/components/ui/alert';
import { Field } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { SubmitButton } from '@/components/ui/submit-button';

export function ResetPasswordForm() {
  const [state, formAction] = useActionState(resetPasswordAction, initialFormState);
  const e = state.fieldErrors ?? {};
  if (e.expired) {
    return (
      <Alert tone="warning" title="This link has expired">
        Please <a href="/forgot-password">ask for a new reset link</a>.
      </Alert>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <Field id="reset-password" label="New password" error={e.password} hint="At least 10 characters.">
        {(c) => <PasswordInput {...c} name="password" autoComplete="new-password" required minLength={10} maxLength={128} autoFocus />}
      </Field>
      <Field id="reset-confirm" label="Confirm new password" error={e.confirmPassword}>
        {(c) => <PasswordInput {...c} name="confirmPassword" autoComplete="new-password" required />}
      </Field>
      <SubmitButton pendingLabel="Saving…" size="lg" className="w-full">
        Save new password
      </SubmitButton>
    </form>
  );
}
