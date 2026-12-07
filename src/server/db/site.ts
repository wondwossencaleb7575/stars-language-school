/**
 * Public site settings and help content (platform_settings is_public rows, FAQ).
 * Every value supplied by Stars Language School is optional: a missing value
 * hides its section (or shows a marked placeholder before launch). Invalid
 * values are ignored rather than rendered.
 */
import 'server-only';
import { unstable_cache } from 'next/cache';
import { z } from 'zod';
import { brand } from '@/config/brand';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { CACHE_TAGS, PUBLIC_REVALIDATE_SECONDS } from './cache';

const text = (max: number) => z.string().trim().min(1).max(max);
const httpsUrl = z.url({ protocol: /^https$/ }).max(500);

const whyPointSchema = z.object({ title: text(120), body: text(600) });
const socialLinkSchema = z.object({ label: text(40), url: httpsUrl });

export interface SiteSettings {
  organizationName: string;
  productName: string;
  logoPath: string | null;
  contact: {
    email: string | null;
    phone: string | null;
    address: string | null;
    hours: string | null;
  };
  socialLinks: Array<{ label: string; url: string }>;
  home: {
    heroTitle: string | null;
    heroSubtitle: string | null;
    introduction: string | null;
    whyPoints: Array<{ title: string; body: string }>;
  };
  about: {
    introduction: string | null;
    mission: string | null;
    vision: string | null;
    philosophy: string | null;
    teachingApproach: string | null;
  };
  /** Before launch: show marked placeholders where school content is missing. */
  showContentPlaceholders: boolean;
}

function pick<T>(schema: z.ZodType<T>, value: unknown): T | null {
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export function parseSiteSettings(rows: Array<{ key: string; value: unknown }>): SiteSettings {
  const v = new Map(rows.map((r) => [r.key, r.value]));
  const str = (key: string, max = 5000) => pick(text(max), v.get(key));
  return {
    organizationName: str('branding.organization_name', 120) ?? brand.organizationName,
    productName: str('branding.product_name', 200) ?? brand.productName,
    logoPath: str('branding.logo_path', 300),
    contact: {
      email: pick(z.email().max(254), v.get('branding.contact_email')) ?? brand.contact.email,
      phone: pick(z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/), v.get('branding.contact_phone')) ?? brand.contact.phone,
      address: str('branding.contact_address', 500),
      hours: str('branding.contact_hours', 300),
    },
    socialLinks: pick(z.array(socialLinkSchema).max(10), v.get('branding.social_links')) ?? [],
    home: {
      heroTitle: str('content.home.hero_title', 140),
      heroSubtitle: str('content.home.hero_subtitle', 400),
      introduction: str('content.home.introduction', 4000),
      whyPoints: pick(z.array(whyPointSchema).max(8), v.get('content.home.why_points')) ?? [],
    },
    about: {
      introduction: str('content.about.introduction'),
      mission: str('content.about.mission'),
      vision: str('content.about.vision'),
      philosophy: str('content.about.philosophy'),
      teachingApproach: str('content.about.teaching_approach'),
    },
    showContentPlaceholders: v.get('site.show_content_placeholders') !== false,
  };
}

export const getSiteSettings = unstable_cache(
  async (): Promise<SiteSettings> => {
    const { data, error } = await createSupabasePublicClient().from('platform_settings').select('key, value');
    if (error) throw new Error(`Could not load site settings: ${error.message}`);
    return parseSiteSettings(data ?? []);
  },
  ['site-settings'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.site] },
);

export interface FaqItem {
  id: string;
  category: string | null;
  question: string;
  answer: string;
}

export const listFaqItems = unstable_cache(
  async (): Promise<FaqItem[]> => {
    const { data, error } = await createSupabasePublicClient()
      .from('faq_items')
      .select('id, category, question, answer')
      .order('sort_order')
      .order('question');
    if (error) throw new Error(`Could not load FAQ: ${error.message}`);
    return data ?? [];
  },
  ['faq-items'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.site] },
);
