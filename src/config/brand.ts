/**
 * Branding for Stars Language School's Digital Learning Platform.
 *
 * The platform represents Stars Language School (the client). Eagle Labs is the
 * development company and does not appear in student-facing UI unless the client
 * chooses to show a credit (see `developerCredit`).
 *
 * Only facts supplied by the client are filled in. Logo, colours, typography and
 * contact details stay null until Stars Language School provides them; the UI then
 * falls back to the neutral tokens in src/app/globals.css. Administrators can
 * override these values at runtime through platform_settings (keys "branding.*").
 *
 * Do not add slogans, achievements, course names, prices or testimonials here.
 */
export interface BrandLogo {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface BrandConfig {
  organizationName: string;
  productName: string;
  industry: string;
  logo: BrandLogo | null;
  contact: {
    email: string | null;
    phone: string | null;
  };
  /** Default interface language (BCP 47). Supported languages are a pending client decision. */
  defaultLocale: string;
  /** Dates (membership start and end) are shown in this time zone (IANA name). */
  timeZone: string;
  developerCredit: {
    name: string;
    /** Pending client decision; off by default so student-facing UI shows only Stars Language School. */
    showInFooter: boolean;
  };
}

export const brand: BrandConfig = {
  organizationName: 'Stars Language School',
  productName: "Stars Language School's Digital Learning Platform",
  industry: 'Language education',
  logo: null,
  contact: {
    email: null,
    phone: null,
  },
  defaultLocale: 'en',
  timeZone: 'Africa/Addis_Ababa',
  developerCredit: {
    name: 'Eagle Labs',
    showInFooter: false,
  },
};
