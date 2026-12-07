'use client';

import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { CheckCircleIcon, CloseIcon, InfoIcon } from '@/components/ui/icons';

// Fixed messages only: the query string picks one, it never supplies text.
const NOTICES: Record<string, { tone: 'success' | 'info'; text: string }> = {
  'signed-out': { tone: 'info', text: 'You have signed out.' },
  'password-updated': { tone: 'success', text: 'Your password has been changed. Other devices have been signed out.' },
  'email-changed': { tone: 'success', text: 'Your email address has been changed.' },
  enrolled: { tone: 'success', text: 'You are enrolled. Enjoy the course!' },
  'profile-saved': { tone: 'success', text: 'Your profile has been saved.' },
};

/** One-time confirmation after a redirect (for example after signing out). */
export function FlashNotice() {
  const params = useSearchParams();
  const pathname = usePathname();
  const code = params.get('notice');
  const notice = code ? NOTICES[code] : undefined;
  const [dismissed, setDismissed] = useState<string | null>(null);

  // Drop ?notice= from the address so a refresh or a shared link does not repeat it.
  useEffect(() => {
    if (!notice) return;
    const next = new URLSearchParams(params.toString());
    next.delete('notice');
    const qs = next.toString();
    window.history.replaceState(window.history.state, '', qs ? `${pathname}?${qs}` : pathname);
  }, [notice, params, pathname]);

  if (!notice || dismissed === code) return null;
  const Icon = notice.tone === 'success' ? CheckCircleIcon : InfoIcon;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4">
      <div
        role="status"
        className="animate-fade-up pointer-events-auto flex max-w-lg items-start gap-3 rounded-xl border border-line bg-surface-raised px-4 py-3 text-sm text-ink shadow-float"
      >
        <Icon className={`mt-0.5 size-5 shrink-0 ${notice.tone === 'success' ? 'text-success' : 'text-info'}`} />
        <p className="flex-1">{notice.text}</p>
        <button
          type="button"
          onClick={() => setDismissed(code)}
          className="-m-1 flex size-8 items-center justify-center rounded-md text-ink-muted hover:bg-surface-sunken hover:text-ink"
          aria-label="Dismiss"
        >
          <CloseIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}
