'use client';

import { useActionState } from 'react';
import { resendConfirmationAction } from '@/server/actions/auth';
import { initialFormState } from '@/server/actions/form-state';
import { Alert } from '@/components/ui/alert';
import { Field, Input } from '@/components/ui/field';
import { SubmitButton } from '@/components/ui/submit-button';

/** Asks for a new confirmation email. The answer never reveals whether the address has an account. */
export function ResendConfirmationForm({ email, showEmailField = false }: { email: string; showEmailField?: boolean }) {
  const [state, formAction] = useActionState(resendConfirmationAction, initialFormState);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      {showEmailField ? (
        <Field id="resend-email" label="Email address" error={state.fieldErrors?.email}>
          {(c) => <Input {...c} name="email" type="email" autoComplete="email" defaultValue={state.values?.email ?? email} required />}
        </Field>
      ) : (
        <input type="hidden" name="email" value={email} />
      )}
      {state.status === 'success' && state.message ? <Alert tone="success">{state.message}</Alert> : null}
      {state.status === 'error' && !showEmailField ? <Alert tone="danger">Enter a valid email address first.</Alert> : null}
      <SubmitButton variant="secondary" pendingLabel="Sending…" className="w-full">
        Send a new confirmation link
      </SubmitButton>
    </form>
  );
}
