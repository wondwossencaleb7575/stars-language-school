'use client';

import { useActionState } from 'react';
import { contactAction } from '@/server/actions/contact';
import { initialFormState } from '@/server/actions/form-state';
import { Alert } from '@/components/ui/alert';
import { Field, Input, Textarea } from '@/components/ui/field';
import { SubmitButton } from '@/components/ui/submit-button';

export function ContactForm({ defaults }: { defaults: { name: string; email: string } }) {
  const [state, formAction] = useActionState(contactAction, initialFormState);

  if (state.status === 'success') {
    return (
      <Alert tone="success" title="Message sent">
        Thank you. The school has received your message and will reply to the email address you gave.
      </Alert>
    );
  }

  const v = state.values ?? {};
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id="contact-name" label="Your name" error={e.name}>
          {(c) => <Input {...c} name="name" autoComplete="name" defaultValue={v.name ?? defaults.name} required maxLength={120} />}
        </Field>
        <Field id="contact-email" label="Email address" error={e.email}>
          {(c) => (
            <Input {...c} name="email" type="email" autoComplete="email" defaultValue={v.email ?? defaults.email} required maxLength={254} />
          )}
        </Field>
      </div>
      <Field id="contact-subject" label="Subject" optional error={e.subject}>
        {(c) => <Input {...c} name="subject" defaultValue={v.subject} maxLength={200} />}
      </Field>
      <Field id="contact-message" label="Message" error={e.message} hint="At least 10 characters.">
        {(c) => <Textarea {...c} name="message" defaultValue={v.message} required minLength={10} maxLength={5000} rows={6} />}
      </Field>
      {/* Honeypot: hidden from people and assistive technology. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">Leave this field empty</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <SubmitButton pendingLabel="Sending…" size="lg">
          Send message
        </SubmitButton>
      </div>
    </form>
  );
}
