'use client';

import { useEffect } from 'react';
import { Button, ButtonLink } from '@/components/ui/button';
import { AlertTriangleIcon } from '@/components/ui/icons';

export default function PublicError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // The digest lets the team find the server log entry; no details are shown to visitors.
    console.error('Page error', error.digest ?? '');
  }, [error]);

  return (
    <div className="page-container flex flex-1 flex-col items-center justify-center gap-4 py-24 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-warning-soft text-warning">
        <AlertTriangleIcon className="size-7" />
      </span>
      <h1 className="text-3xl text-ink">This page could not be loaded</h1>
      <p className="max-w-md text-ink-muted">
        Something went wrong while loading this page. Please try again. If it keeps happening, come back a little later.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <ButtonLink href="/" variant="secondary">
          Go to the home page
        </ButtonLink>
      </div>
    </div>
  );
}
