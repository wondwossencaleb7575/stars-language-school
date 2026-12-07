import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalDocument, ToBeConfirmed } from '@/components/site/legal-document';
import { getSiteSettings } from '@/server/db/site';

export const metadata: Metadata = { title: 'Privacy policy', description: 'How the learning platform handles personal information.' };

export default async function PrivacyPage() {
  const { organizationName: org } = await getSiteSettings();
  return (
    <LegalDocument
      title="Privacy policy"
      intro={
        <p>
          This policy explains what personal information {org}&rsquo;s learning platform collects, why, and the choices you
          have. It covers this website and the student dashboard.
        </p>
      }
      sections={[
        {
          id: 'who',
          title: 'Who is responsible',
          body: (
            <p>
              {org} runs this platform and is responsible for your information. You can reach the school through the{' '}
              <Link href="/contact">contact page</Link>. <ToBeConfirmed>the school&rsquo;s legal name and postal address</ToBeConfirmed>
            </p>
          ),
        },
        {
          id: 'collect',
          title: 'What we collect',
          body: (
            <ul>
              <li>
                <strong>Account details:</strong> your full name, email address and password. Passwords are stored only as
                a secure one-way hash by our authentication provider; nobody at the school can read them.
              </li>
              <li>
                <strong>Profile details you choose to add:</strong> a display name, a phone number and a profile picture.
              </li>
              <li>
                <strong>Learning records:</strong> the courses you enroll in, your memberships and, once lesson tracking is
                available, your progress.
              </li>
              <li>
                <strong>Messages:</strong> what you send through the contact form, with your name and email address.
              </li>
              <li>
                <strong>Security records:</strong> the date you accepted these terms, and short-lived counters that limit
                repeated attempts (for example failed sign-ins). Counters store a one-way hash of your IP address or email,
                not the address itself.
              </li>
            </ul>
          ),
        },
        {
          id: 'use',
          title: 'How we use it',
          body: (
            <ul>
              <li>To create and secure your account and keep you signed in.</li>
              <li>To give you access to the courses you are enrolled in and the courses your membership includes.</li>
              <li>To send emails you need: confirming your address, resetting your password and changing your email.</li>
              <li>To answer the messages you send us.</li>
              <li>To protect the platform from abuse.</li>
            </ul>
          ),
        },
        {
          id: 'cookies',
          title: 'Cookies',
          body: (
            <p>
              The platform uses only the cookies it needs to keep you signed in. They cannot be read by scripts on the page
              and expire when your session ends or you sign out. There are no advertising or analytics cookies.
            </p>
          ),
        },
        {
          id: 'sharing',
          title: 'Who we share it with',
          body: (
            <>
              <p>
                We do not sell your information. It is processed by the service providers that run the platform for us:
                Supabase (accounts, database and file storage) and the website hosting provider. Video and online payment
                providers will be listed here when those features launch.
              </p>
              <p>
                <ToBeConfirmed>hosting provider and the regions where data is stored</ToBeConfirmed>
              </p>
            </>
          ),
        },
        {
          id: 'retention',
          title: 'How long we keep it',
          body: (
            <p>
              We keep your account information while your account is open. Contact messages and learning records are kept
              for as long as the school needs them to support you. <ToBeConfirmed>exact retention periods</ToBeConfirmed>
            </p>
          ),
        },
        {
          id: 'rights',
          title: 'Your choices and rights',
          body: (
            <ul>
              <li>You can see and correct your name, display name, phone number and picture in your dashboard profile.</li>
              <li>You can change your password at any time.</li>
              <li>
                You can ask for a copy of your information or for your account to be deleted through the{' '}
                <Link href="/contact">contact page</Link>.
              </li>
            </ul>
          ),
        },
        {
          id: 'security',
          title: 'Security',
          body: (
            <p>
              Access to every record is checked by the database itself, so students can only see their own information.
              Connections are encrypted, and profile pictures are stored privately and shown only through short-lived
              links.
            </p>
          ),
        },
        {
          id: 'changes',
          title: 'Changes to this policy',
          body: <p>If this policy changes, the version and date above change too, and you may be asked to review it again.</p>,
        },
      ]}
    />
  );
}
