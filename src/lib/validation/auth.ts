/**
 * Form schemas for authentication and profile. Shared by the Server Actions
 * (authoritative) and unit tests. Messages are written for students.
 */
import { z } from 'zod';
import { passwordSchema } from './common';

/**
 * Run the "passwords match" check even when another field (for example the
 * email) is invalid, so the student sees every problem at once. Zod skips
 * object refinements after field errors unless told when to run them.
 */
const bothPasswordsGiven = (payload: { value: unknown }) => {
  const v = payload.value as { password?: unknown; confirmPassword?: unknown };
  return typeof v.password === 'string' && typeof v.confirmPassword === 'string' && v.confirmPassword.length > 0;
};

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'Enter your full name.')
  .max(120, 'Use at most 120 characters.')
  .refine((v) => !/[<>{}\u0000-\u001f]/.test(v), 'Use letters, spaces and ordinary punctuation only.');

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .max(254)
    .pipe(z.email('Enter a valid email address.'))
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Enter your password.').max(128, 'Use at most 128 characters.'),
});

export const emailOnlySchema = z.object({
  email: signInSchema.shape.email,
});

export const registerSchema = z
  .object({
    fullName: fullNameSchema,
    email: signInSchema.shape.email,
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your password.'),
    acceptTerms: z.literal('on', { error: 'You need to accept the Terms and Conditions and the Privacy Policy.' }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match.',
    when: bothPasswordsGiven,
  });

export const newPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match.',
    when: bothPasswordsGiven,
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(128),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match.',
    when: bothPasswordsGiven,
  })
  .refine((v) => v.password !== v.currentPassword, { path: ['password'], message: 'Choose a password different from your current one.' });

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === '' ? null : v));

export const profileSchema = z.object({
  fullName: fullNameSchema,
  displayName: optionalText(60, 'Use at most 60 characters.').refine(
    (v) => v === null || !/[<>{}\u0000-\u001f]/.test(v),
    'Use letters, spaces and ordinary punctuation only.',
  ),
  phone: optionalText(20, 'Use at most 20 characters.').refine(
    (v) => v === null || /^\+?[0-9 ()-]{7,20}$/.test(v),
    'Enter a phone number with digits, spaces, brackets or dashes (for example +251 91 234 5678).',
  ),
});

export const contactSchema = z.object({
  name: fullNameSchema,
  email: signInSchema.shape.email,
  subject: optionalText(200, 'Use at most 200 characters.'),
  message: z.string().trim().min(10, 'Write at least 10 characters.').max(5000, 'Use at most 5,000 characters.'),
});
