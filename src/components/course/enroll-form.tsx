'use client';

import { useActionState } from 'react';
import { enrollAction } from '@/server/actions/enroll';
import { initialFormState } from '@/server/actions/form-state';
import { Alert } from '@/components/ui/alert';
import { SubmitButton } from '@/components/ui/submit-button';

export function EnrollForm({ courseId, courseSlug, label }: { courseId: string; courseSlug: string; label: string }) {
  const [state, formAction] = useActionState(enrollAction, initialFormState);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="courseSlug" value={courseSlug} />
      {state.status === 'error' && state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <SubmitButton pendingLabel="Enrolling…" size="lg" className="w-full">
        {label}
      </SubmitButton>
    </form>
  );
}
