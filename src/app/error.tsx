'use client';

import Link from 'next/link';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const dbDown = /DATABASE_URL|ECONNREFUSED|authentication failed|P1001|P1000/i.test(error.message);
  return (
    <main className="mx-auto max-w-xl px-6 py-32 text-center">
      <h1 className="font-display text-3xl font-bold">
        {dbDown ? 'The catalogue can’t be reached' : 'This page didn’t load'}
      </h1>
      <p className="mt-3 text-muted">
        {dbDown
          ? 'Reelhaven couldn’t connect to its database. Check DATABASE_URL in .env and that PostgreSQL is running.'
          : 'Something went wrong while loading this page. Try again, and if it keeps happening, come back later.'}
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <button onClick={reset} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink">Try again</button>
        <Link href="/" className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold">Go home</Link>
      </div>
    </main>
  );
}
