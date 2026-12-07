'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { signInAction } from '@/server/actions/auth';
import { initialFormState } from '@/server/actions/form-state';
import { Alert } from '@/components/ui/alert';
import { Field, Input } from '@/components/ui/field';
import { PasswordInput } from '@/components/ui/password-input';
import { SubmitButton } from '@/components/ui/submit-button';
import { ResendConfirmationForm } from './resend-confirmation-form';

export function LoginForm({ next }: { next: string | null }) {
  const [state, formAction] = useActionState(signInAction, initialFormState);
  const e = state.fieldErrors ?? {};
  const unconfirmed = e.unconfirmed === 'true';
  return (
    <div className="flex flex-col gap-6">
      <form action={formAction} className="flex flex-col gap-5" noValidate>
        {state.status === 'error' && state.message ? (
          <Alert tone={unconfirmed ? 'warning' : 'danger'}>{state.message}</Alert>
        ) : null}
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <Field id="login-email" label="Email address" error={e.email}>
          {(c) => (
            <Input {...c} name="email" type="email" autoComplete="email" inputMode="email" defaultValue={state.values?.email} required autoFocus />
          )}
        </Field>
        <div className="flex flex-col gap-2">
          <Field id="login-password" label="Password" error={e.password}>
            {(c) => <PasswordInput {...c} name="password" autoComplete="current-password" required />}
          </Field>
          <Link href="/forgot-password" className="self-end text-sm font-semibold text-brand hover:underline">
            Forgot your password?
          </Link>
        </div>
        <SubmitButton pendingLabel="Signing in…" size="lg" className="w-full">
          Sign in
        </SubmitButton>
      </form>
      {unconfirmed && state.values?.email ? <ResendConfirmationForm email={state.values.email} /> : null}
    </div>
  );
}
