import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-4 px-6 py-16">
      <h1 className="font-heading text-3xl font-semibold text-ink">Page not found</h1>
      <p className="text-ink-muted">The page you are looking for does not exist or has moved.</p>
      <Link href="/" className="font-medium text-brand underline underline-offset-4 hover:text-brand-hover">
        Go to the home page
      </Link>
    </main>
  );
}
