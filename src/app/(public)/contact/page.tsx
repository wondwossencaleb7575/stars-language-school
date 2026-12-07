import type { Metadata } from 'next';
import { ContactForm } from '@/components/forms/contact-form';
import { ContactDetails } from '@/components/site/contact-details';
import { Card, CardBody } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/section';
import { getStudentContext } from '@/server/auth/session';
import { getSiteSettings } from '@/server/db/site';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Send a message to the school.',
};

export default async function ContactPage() {
  const [settings, ctx] = await Promise.all([getSiteSettings(), getStudentContext()]);
  return (
    <>
      <PageHeader
        eyebrow="Contact"
        title={`Get in touch with ${settings.organizationName}`}
        description="Questions about courses, memberships or your account? Send a message and the school will reply by email."
      />
      <div className="page-container grid grid-cols-1 gap-10 py-12 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardBody className="sm:p-8">
            <h2 className="mb-6 text-2xl text-ink">Send a message</h2>
            <ContactForm defaults={{ name: ctx?.profile.fullName ?? '', email: ctx?.email ?? '' }} />
          </CardBody>
        </Card>
        <aside aria-labelledby="contact-details-title" className="flex flex-col gap-5">
          <h2 id="contact-details-title" className="text-2xl text-ink">
            Contact details
          </h2>
          <ContactDetails settings={settings} />
          <p className="text-sm leading-relaxed text-ink-muted">
            We use the details you send only to answer your message. See the <a href="/privacy" className="font-medium text-brand underline underline-offset-2">privacy policy</a>.
          </p>
        </aside>
      </div>
    </>
  );
}
