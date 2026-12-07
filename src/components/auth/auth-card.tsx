import type { ReactNode } from 'react';

export function AuthHeading({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-2">
      <h1 className="text-3xl text-ink sm:text-4xl">{title}</h1>
      {description ? <p className="text-ink-muted">{description}</p> : null}
    </div>
  );
}
