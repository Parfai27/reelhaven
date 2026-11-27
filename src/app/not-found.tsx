import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-32 text-center">
      <p className="font-display text-[7rem] font-extrabold leading-none tracking-[-0.05em] text-surface-2" style={{ fontStretch: '75%' }}>
        404
      </p>
      <h1 className="mt-2 font-display text-3xl font-bold">This reel is missing</h1>
      <p className="mt-3 text-muted">The page or title you followed doesn’t exist. It may have been removed or the link has a typo.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/" className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink">Go home</Link>
        <Link href="/browse" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold">Browse titles</Link>
      </div>
    </main>
  );
}
