import Image from 'next/image';
import Link from 'next/link';
import { brand } from '@/config/brand';
import { cn } from '@/lib/utils/cn';

/**
 * Stars Language School's name as the site mark. Uses the school's logo once it
 * is supplied (brand.logo); until then a TEXT-ONLY wordmark, so no logo is invented.
 */
export function Wordmark({ className, inverse = false }: { className?: string; inverse?: boolean }) {
  return (
    <Link
      href="/"
      className={cn('group inline-flex items-center gap-2.5 rounded-md', className)}
      aria-label={`${brand.organizationName}, home`}
    >
      {brand.logo ? (
        <Image src={brand.logo.src} alt="" width={brand.logo.width} height={brand.logo.height} className="h-9 w-auto" priority />
      ) : null}
      <span
        className={cn(
          'font-heading text-lg leading-none font-semibold tracking-tight sm:text-xl',
          inverse ? 'text-white' : 'text-brand-strong',
        )}
      >
        {brand.organizationName}
      </span>
    </Link>
  );
}
