'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { CloseIcon, MenuIcon } from '@/components/ui/icons';
import { NavLink } from './nav-link';

/**
 * Phone and tablet navigation: a disclosure panel under the header.
 * Escape closes it and returns focus to the button; it closes on navigation.
 */
export function MobileNav({ items, footer }: { items: ReadonlyArray<{ href: string; label: string }>; footer?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-11 items-center justify-center rounded-lg text-ink hover:bg-surface-sunken"
      >
        {open ? <CloseIcon className="size-6" /> : <MenuIcon className="size-6" />}
        <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-line bg-surface-raised shadow-float"
      >
        <nav aria-label="Main" className="page-container flex flex-col gap-1 py-4">
          {items.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-surface-sunken"
              activeClassName="bg-brand-soft text-brand"
              onNavigate={() => setOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
          {footer ? <div className="mt-3 flex flex-col gap-2 border-t border-line pt-4">{footer}</div> : null}
        </nav>
      </div>
    </div>
  );
}
