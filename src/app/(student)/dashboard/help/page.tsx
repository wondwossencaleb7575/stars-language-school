import type { Metadata } from 'next';
import Link from 'next/link';
import { FaqList } from '@/components/site/faq-list';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { BookOpenIcon, CardIcon, ChatIcon, ShieldIcon } from '@/components/ui/icons';
import { requireStudent } from '@/server/auth/session';
import { listFaqItems } from '@/server/db/site';

export const metadata: Metadata = { title: 'Help' };

const guides = [
  { icon: BookOpenIcon, title: 'Enrolling in a course', body: 'Open a course from the catalog and use the button in its access box. Free courses open at once.', href: '/courses', cta: 'Browse courses' },
  { icon: CardIcon, title: 'Memberships', body: 'A membership opens the courses its plan includes while it is active. Online payment arrives soon.', href: '/dashboard/membership', cta: 'My membership' },
  { icon: ShieldIcon, title: 'Account security', body: 'Change your password or sign out on all devices from your profile page.', href: '/dashboard/profile', cta: 'Profile & security' },
];

export default async function HelpPage() {
  await requireStudent('/dashboard/help');
  const faqs = await listFaqItems();
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl text-ink sm:text-4xl">Help</h1>
        <p className="text-ink-muted">Quick guides, common questions and how to reach the school.</p>
      </header>
      <ul className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {guides.map((g) => (
          <li key={g.title}>
            <Card className="h-full">
              <CardBody className="flex h-full flex-col gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <g.icon className="size-5" />
                </span>
                <h2 className="text-lg text-ink">{g.title}</h2>
                <p className="text-sm leading-relaxed text-ink-muted">{g.body}</p>
                <Link href={g.href} className="mt-auto text-sm font-semibold text-brand hover:underline">
                  {g.cta}
                </Link>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
      {faqs.length > 0 ? (
        <section aria-labelledby="help-faq" className="flex flex-col gap-4">
          <h2 id="help-faq" className="text-2xl text-ink">
            Frequently asked questions
          </h2>
          <FaqList items={faqs} />
        </section>
      ) : null}
      <Card>
        <CardBody className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <ChatIcon className="mt-1 size-6 shrink-0 text-brand" />
            <div>
              <p className="font-heading text-lg font-semibold text-ink">Still need help?</p>
              <p className="text-sm text-ink-muted">Send a message to the school. Your name and email are filled in for you.</p>
            </div>
          </div>
          <ButtonLink href="/contact">Contact the school</ButtonLink>
        </CardBody>
      </Card>
    </div>
  );
}
