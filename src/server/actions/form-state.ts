/** Result shape shared by every form Server Action (used with React's useActionState). */
export interface FormState {
  status: 'idle' | 'error' | 'success';
  /** A plain, non-technical sentence for the user. */
  message?: string;
  /** Per-field messages, keyed by input name. */
  fieldErrors?: Record<string, string>;
  /** Echo of safe text inputs so a failed form keeps what the user typed (never passwords). */
  values?: Record<string, string>;
}

export const initialFormState: FormState = { status: 'idle' };

/** First zod issue message per field. */
export function fieldErrorsFrom(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form');
    out[key] ??= issue.message;
  }
  return out;
}

export function text(formData: FormData, name: string): string {
  const v = formData.get(name);
  return typeof v === 'string' ? v : '';
}
