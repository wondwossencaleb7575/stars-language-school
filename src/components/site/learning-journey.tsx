import { BookOpenIcon, CompassIcon, MailIcon, UserIcon } from '@/components/ui/icons';

// How the platform works. These steps describe the software itself, not the school.
const steps = [
  {
    icon: UserIcon,
    title: 'Create your account',
    body: 'Register with your name and email address. It is free and takes a minute.',
  },
  {
    icon: MailIcon,
    title: 'Confirm your email',
    body: 'Open the link we send you to activate your account and keep it secure.',
  },
  {
    icon: CompassIcon,
    title: 'Choose your course',
    body: 'Browse the catalog, preview lessons and enroll in free courses or those your membership includes.',
  },
  {
    icon: BookOpenIcon,
    title: 'Learn at your pace',
    body: 'Your dashboard keeps your courses, membership and account settings in one place.',
  },
] as const;

export function LearningJourney() {
  return (
    <ol className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {steps.map((step, i) => (
        <li key={step.title} className="relative flex flex-col gap-3 rounded-2xl border border-line bg-surface-raised p-6 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <step.icon className="size-5" />
            </span>
            <span className="font-heading text-3xl font-semibold text-ink-subtle" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
          </div>
          <h3 className="text-lg text-ink">
            <span className="sr-only">Step {i + 1}: </span>
            {step.title}
          </h3>
          <p className="text-[0.9375rem] leading-relaxed text-ink-muted">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
