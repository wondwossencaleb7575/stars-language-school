'use client';

import { BookOpenIcon, CardIcon, HelpIcon, HomeIcon, UserIcon } from '@/components/ui/icons';
import { NavLink } from '@/components/layout/nav-link';
import { cn } from '@/lib/utils/cn';
import { DASHBOARD_NAV } from './nav';

const icons = { home: HomeIcon, book: BookOpenIcon, card: CardIcon, user: UserIcon, help: HelpIcon } as const;

/** Sidebar list on large screens, a scrollable tab row on small ones. */
export function DashboardNav({ variant }: { variant: 'sidebar' | 'tabs' }) {
  return (
    <ul className={cn(variant === 'sidebar' ? 'flex flex-col gap-1' : 'flex gap-1 overflow-x-auto px-4 sm:px-6')}>
      {DASHBOARD_NAV.map((item) => {
        const Icon = icons[item.icon];
        return (
          <li key={item.href} className="shrink-0">
            <NavLink
              href={item.href}
              exact={item.exact}
              className={cn(
                'flex items-center gap-3 font-medium text-ink-muted transition-colors hover:text-ink',
                variant === 'sidebar'
                  ? 'rounded-lg px-3 py-2.5 hover:bg-surface-sunken'
                  : 'min-h-11 border-b-2 border-transparent px-3 text-sm whitespace-nowrap',
              )}
              activeClassName={
                variant === 'sidebar'
                  ? 'bg-brand-soft text-brand hover:bg-brand-soft hover:text-brand'
                  : 'border-brand text-brand hover:text-brand'
              }
            >
              <Icon className={variant === 'sidebar' ? 'size-5' : 'size-4'} />
              {item.label}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
}
