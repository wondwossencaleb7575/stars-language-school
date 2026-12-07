'use client';

import { useActionState, useRef, useState } from 'react';
import { changePasswordAction, removeAvatarAction, updateProfileAction, uploadAvatarAction } from '@/server/actions/account';
import { initialFormState } from '@/server/actions/form-state';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Field, Input } from '@/components/ui/field';
import { UploadIcon } from '@/components/ui/icons';
import { PasswordInput } from '@/components/ui/password-input';
import { SubmitButton } from '@/components/ui/submit-button';

export function ProfileDetailsForm({ defaults }: { defaults: { fullName: string; displayName: string; phone: string } }) {
  const [state, formAction] = useActionState(updateProfileAction, initialFormState);
  const e = state.fieldErrors ?? {};
  const v = state.values ?? defaults;
  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.status === 'error' && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      {state.status === 'success' && state.message ? <Alert tone="success">{state.message}</Alert> : null}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id="profile-full-name" label="Full name" error={e.fullName}>
          {(c) => <Input {...c} name="fullName" autoComplete="name" defaultValue={v.fullName} required maxLength={120} />}
        </Field>
        <Field id="profile-display-name" label="Display name" optional error={e.displayName} hint="Shown in your dashboard instead of your full name.">
          {(c) => <Input {...c} name="displayName" autoComplete="nickname" defaultValue={v.displayName} maxLength={60} />}
        </Field>
      </div>
      <Field id="profile-phone" label="Phone number" optional error={e.phone} hint="Used by the school only to contact you about your learning.">
        {(c) => <Input {...c} name="phone" type="tel" autoComplete="tel" defaultValue={v.phone} maxLength={20} className="sm:max-w-xs" />}
      </Field>
      <div>
        <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
      </div>
    </form>
  );
}

export function AvatarForm({ name, avatarUrl }: { name: string; avatarUrl: string | null }) {
  const [state, formAction] = useActionState(uploadAvatarAction, initialFormState);
  const [removeState, removeAction] = useActionState(removeAvatarAction, initialFormState);
  const [preview, setPreview] = useState<string | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const message = removeState.message && removeState.status !== 'idle' ? removeState : state;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <Avatar name={name} src={preview ?? avatarUrl} size="xl" />
        <form ref={formRef} action={formAction} className="flex flex-1 flex-col gap-3">
          <label htmlFor="avatar-file" className="text-sm font-semibold text-ink">
            Profile picture
          </label>
          <p id="avatar-hint" className="text-sm text-ink-muted">
            JPEG, PNG or WebP, up to 2 MB. Only you and the school&rsquo;s administrators can see it.
          </p>
          <input
            id="avatar-file"
            name="avatar"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-describedby={`avatar-hint${state.fieldErrors?.avatar || tooLarge ? ' avatar-error' : ''}`}
            aria-invalid={state.fieldErrors?.avatar || tooLarge ? true : undefined}
            onChange={(event) => {
              const file = event.target.files?.[0];
              setTooLarge(Boolean(file && file.size > 2 * 1024 * 1024));
              setPreview(file && file.size <= 2 * 1024 * 1024 ? URL.createObjectURL(file) : null);
            }}
            className="block w-full text-sm text-ink-muted file:mr-4 file:min-h-10 file:cursor-pointer file:rounded-lg file:border file:border-line-strong file:bg-surface-raised file:px-4 file:text-sm file:font-semibold file:text-ink hover:file:bg-brand-soft"
          />
          {state.fieldErrors?.avatar || tooLarge ? (
            <p id="avatar-error" className="text-sm font-medium text-danger">
              {tooLarge ? 'The picture is larger than 2 MB. Choose a smaller one.' : state.fieldErrors?.avatar}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <SubmitButton pendingLabel="Uploading…" size="sm">
              <UploadIcon className="size-4" />
              Upload picture
            </SubmitButton>
          </div>
        </form>
      </div>
      {avatarUrl ? (
        <form action={removeAction}>
          <SubmitButton variant="ghost" size="sm" pendingLabel="Removing…" className="text-danger">
            Remove current picture
          </SubmitButton>
        </form>
      ) : null}
      {message.status === 'success' && message.message ? <Alert tone="success">{message.message}</Alert> : null}
      {message.status === 'error' && message.message ? <Alert tone="danger">{message.message}</Alert> : null}
    </div>
  );
}

export function ChangePasswordForm() {
  const [state, formAction] = useActionState(changePasswordAction, initialFormState);
  const e = state.fieldErrors ?? {};
  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate key={state.status === 'success' ? 'done' : 'form'}>
      {state.status === 'error' && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      {state.status === 'success' && state.message ? <Alert tone="success">{state.message}</Alert> : null}
      <Field id="current-password" label="Current password" error={e.currentPassword}>
        {(c) => <PasswordInput {...c} name="currentPassword" autoComplete="current-password" required className="sm:max-w-sm" />}
      </Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field id="new-password" label="New password" error={e.password} hint="At least 10 characters.">
          {(c) => <PasswordInput {...c} name="password" autoComplete="new-password" required minLength={10} maxLength={128} />}
        </Field>
        <Field id="confirm-new-password" label="Confirm new password" error={e.confirmPassword}>
          {(c) => <PasswordInput {...c} name="confirmPassword" autoComplete="new-password" required />}
        </Field>
      </div>
      <div>
        <SubmitButton pendingLabel="Changing password…">Change password</SubmitButton>
      </div>
    </form>
  );
}
