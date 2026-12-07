import type { SiteSettings } from '@/server/db/site';
import { ClockIcon, ExternalLinkIcon, MailIcon, MapPinIcon, PhoneIcon } from '@/components/ui/icons';
import { PendingContent } from '@/components/ui/pending-content';

/** Contact information exactly as configured by the school (platform settings). */
export function ContactDetails({ settings }: { settings: SiteSettings }) {
  const { contact, socialLinks } = settings;
  const rows = [
    contact.email && { icon: MailIcon, label: 'Email', value: contact.email, href: `mailto:${contact.email}` },
    contact.phone && { icon: PhoneIcon, label: 'Phone', value: contact.phone, href: `tel:${contact.phone.replace(/[^+0-9]/g, '')}` },
    contact.address && { icon: MapPinIcon, label: 'Address', value: contact.address },
    contact.hours && { icon: ClockIcon, label: 'Opening hours', value: contact.hours },
  ].filter((r): r is { icon: typeof MailIcon; label: string; value: string; href?: string } => Boolean(r));

  if (rows.length === 0 && socialLinks.length === 0) {
    return settings.showContentPlaceholders ? (
      <PendingContent label="contact details">Email, phone, address and opening hours appear here once configured.</PendingContent>
    ) : null;
  }

  return (
    <div className="flex flex-col gap-5">
      {rows.length > 0 ? (
        <dl className="flex flex-col gap-4">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <r.icon className="size-5" />
              </span>
              <div className="min-w-0">
                <dt className="text-sm font-semibold text-ink">{r.label}</dt>
                <dd className="text-ink-muted break-words whitespace-pre-line">
                  {r.href ? (
                    <a href={r.href} className="font-medium text-brand underline-offset-2 hover:underline">
                      {r.value}
                    </a>
                  ) : (
                    r.value
                  )}
                </dd>
              </div>
            </div>
          ))}
        </dl>
      ) : null}
      {socialLinks.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label="Social media">
          {socialLinks.map((s) => (
            <li key={s.url}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-raised px-3 py-1.5 text-sm font-medium text-ink hover:border-brand/40 hover:text-brand"
              >
                {s.label}
                <ExternalLinkIcon className="size-3.5" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
