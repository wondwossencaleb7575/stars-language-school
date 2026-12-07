import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalDocument, ToBeConfirmed } from '@/components/site/legal-document';
import { getSiteSettings } from '@/server/db/site';

export const metadata: Metadata = { title: 'Terms and conditions', description: 'The terms for using the learning platform.' };

export default async function TermsPage() {
  const { organizationName: org } = await getSiteSettings();
  return (
    <LegalDocument
      title="Terms and conditions"
      intro={
        <p>
          These terms apply when you create an account on {org}&rsquo;s learning platform and use its courses. By
          registering you confirm that you have read them and the <Link href="/privacy">privacy policy</Link>.
        </p>
      }
      sections={[
        {
          id: 'account',
          title: 'Your account',
          body: (
            <ul>
              <li>Give accurate details when you register and keep them up to date.</li>
              <li>Your account is for you alone. Do not share your password or let others use your account.</li>
              <li>Tell the school straight away if you think someone else has used your account.</li>
              <li>
                <ToBeConfirmed>minimum age, and whether a parent or guardian must register younger students</ToBeConfirmed>
              </li>
            </ul>
          ),
        },
        {
          id: 'courses',
          title: 'Courses and learning materials',
          body: (
            <ul>
              <li>Courses, lessons, videos and documents are for your personal learning.</li>
              <li>Do not copy, record, download, share or publish course materials unless the school allows it.</li>
              <li>The school may update, reorganise or retire courses over time.</li>
            </ul>
          ),
        },
        {
          id: 'membership',
          title: 'Memberships and payments',
          body: (
            <>
              <p>
                A membership gives access to the courses its plan includes for the period shown on the plan. Access to
                courses opened through a membership ends when the membership ends.
              </p>
              <p>
                Online payment is not available on the platform yet. When it launches, prices are shown before you pay and
                are charged in the currency displayed.
              </p>
              <p>
                <ToBeConfirmed>renewal, cancellation and refund policy</ToBeConfirmed>
              </p>
            </>
          ),
        },
        {
          id: 'use',
          title: 'Acceptable use',
          body: (
            <ul>
              <li>Do not try to get around access controls, open lessons you have not been given access to, or disrupt the platform.</li>
              <li>Do not use automated tools to collect content from the platform.</li>
              <li>Be respectful in any message you send to the school.</li>
            </ul>
          ),
        },
        {
          id: 'suspension',
          title: 'Suspension and closing your account',
          body: (
            <p>
              The school may suspend an account or an enrollment that breaks these terms. You can ask the school to close
              your account at any time through the <Link href="/contact">contact page</Link>.
            </p>
          ),
        },
        {
          id: 'liability',
          title: 'Availability and liability',
          body: (
            <p>
              The school works to keep the platform available and accurate but cannot promise it will always be
              uninterrupted. <ToBeConfirmed>limitation of liability and governing law</ToBeConfirmed>
            </p>
          ),
        },
        {
          id: 'changes',
          title: 'Changes to these terms',
          body: <p>If these terms change, the version and date above change too, and you may be asked to accept the new version.</p>,
        },
      ]}
    />
  );
}
