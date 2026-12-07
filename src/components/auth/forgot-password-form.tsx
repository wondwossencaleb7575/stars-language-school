'use client';

import { useActionState } from 'react';
import { requestPasswordResetAction } from '@/server/actions/auth';
import { initialFormState } from '@/server/actions/form-state';
import { Alert } from '@/components/ui/alert';
import { Field, Input } from '@/components/ui/field';
import { SubmitButton } from '@/components/ui/submit-button';

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(requestPasswordResetAction, initialFormState);
  if (state.status === 'success') {
    return (
      <Alert tone="success" title="Check your email">
        If <strong>{state.values?.email}</strong> has an account, we have sent a link to choose a new password. The link
        works once and expires after a short time.
      </Alert>
    );
  }
  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <Field id="forgot-email" label="Email address" error={state.fieldErrors?.email}>
        {(c) => <Input {...c} name="email" type="email" autoComplete="email" inputMode="email" defaultValue={state.values?.email} required autoFocus />}
      </Field>
      <SubmitButton pendingLabel="Sending…" size="lg" className="w-full">
        Send reset link
      </SubmitButton>
    </form>
  );
}
