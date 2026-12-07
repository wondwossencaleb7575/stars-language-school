import Image from 'next/image';
import { cn } from '@/lib/utils/cn';

// Tints within the neutral brand family, picked per course so a catalog without
// images still looks deliberate. Real cover images replace them when uploaded.
const palettes = [
  'from-[oklch(0.42_0.1_264)] to-[oklch(0.3_0.08_280)]',
  'from-[oklch(0.45_0.09_230)] to-[oklch(0.32_0.07_250)]',
  'from-[oklch(0.44_0.08_300)] to-[oklch(0.31_0.07_285)]',
  'from-[oklch(0.46_0.07_200)] to-[oklch(0.33_0.06_225)]',
  'from-[oklch(0.4_0.06_255)] to-[oklch(0.26_0.05_265)]',
];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

export function CourseCover({
  title,
  slug,
  coverUrl,
  label,
  className,
  priority = false,
  sizes = '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw',
}: {
  title: string;
  slug: string;
  coverUrl: string | null;
  label?: string | null;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  if (coverUrl) {
    return (
      <div className={cn('relative aspect-[16/9] overflow-hidden bg-surface-sunken', className)}>
        <Image src={coverUrl} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
      </div>
    );
  }
  const initial = title.replace(/^demo:\s*/i, '').trim().charAt(0).toUpperCase() || '•';
  return (
    <div
      aria-hidden="true"
      className={cn('relative aspect-[16/9] overflow-hidden bg-gradient-to-br', palettes[hash(slug) % palettes.length], className)}
    >
      <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:16px_16px] [mask-image:linear-gradient(135deg,black,transparent_70%)]" />
      <div className="absolute -right-6 -bottom-10 font-heading text-[9rem] leading-none font-semibold text-white/15 select-none">
        {initial}
      </div>
      {label ? (
        <span className="absolute top-3 left-3 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white ring-1 ring-white/25 backdrop-blur-sm">
          {label}
        </span>
      ) : null}
    </div>
  );
}
