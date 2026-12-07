import localFont from 'next/font/local';

/** Inter (SIL OFL): interface text. Latin subset, variable weight, self-hosted. */
export const inter = localFont({
  src: './fonts/inter-latin-wght.woff2',
  variable: '--font-inter',
  weight: '100 900',
  display: 'swap',
  fallback: ['ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
});

/** Fraunces (SIL OFL): headings. Latin subset, variable weight, self-hosted. */
export const fraunces = localFont({
  src: './fonts/fraunces-latin-wght.woff2',
  variable: '--font-fraunces',
  weight: '100 900',
  display: 'swap',
  fallback: ['ui-serif', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
});
