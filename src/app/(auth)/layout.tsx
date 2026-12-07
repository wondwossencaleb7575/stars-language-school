import type { ReactNode } from 'react';
import Link from 'next/link';
import { Wordmark } from '@/components/layout/wordmark';
import { BookOpenIcon, LayersIcon, ShieldIcon } from '@/components/ui/icons';
import { brand } from '@/config/brand';

// What the platform does (software facts, not claims about the school).
const points = [
  { icon: BookOpenIcon, text: 'Your courses and lessons in one dashboard' },
  { icon: LayersIcon, text: 'Membership access to every course your plan includes' },
  { icon: ShieldIcon, text: 'A secure account with email confirmation' },
];

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 min-h-dvh flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="bg-brand-gradient relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0 opacity-25 [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(160deg,black,transparent_75%)]" />
        <Wordmark inverse className="relative" />
        <div className="relative flex max-w-md flex-col gap-8">
          <p className="font-heading text-4xl leading-tight font-semibold">Learning, organised in one place.</p>
          <ul className="flex flex-col gap-4">
            {points.map((p) => (
              <li key={p.text} className="flex items-center gap-3 text-white/85">
                <span className="flex size-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
                  <p.icon className="size-5" />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/60">{brand.productName}</p>
      </aside>
      <div className="flex flex-col">
        <header className="flex items-center justify-between px-5 py-5 sm:px-8">
          <Wordmark className="lg:invisible" />
          <Link href="/" className="text-sm font-semibold text-ink-muted hover:text-brand">
            Back to website
          </Link>
        </header>
        <main id="main" className="flex flex-1 items-center justify-center px-5 pt-4 pb-16 sm:px-8">
          <div className="animate-fade-up w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
