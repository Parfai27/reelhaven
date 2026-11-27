import type { Metadata } from 'next';
import Form from 'next/form';
import { Search } from 'lucide-react';
import { browse } from '@/lib/queries';
import { MediaCard } from '@/components/MediaCard';

type Props = { searchParams: Promise<{ q?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams;
  return { title: q ? `Results for “${q}”` : 'Search', robots: { index: false } };
}

export default async function SearchPage({ searchParams }: Props) {
  const q = ((await searchParams).q ?? '').trim().slice(0, 100);
  const items = q ? await browse({ q, sort: 'az' }) : [];

  return (
    <main className="px-4 pt-6 sm:px-8 lg:px-12">
      <Form action="/search" className="relative max-w-2xl">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
        <label htmlFor="q" className="sr-only">Search titles</label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          autoFocus
          placeholder="Find a movie or series"
          className="h-14 w-full rounded-full border border-line bg-surface pl-12 pr-5 text-lg outline-none focus:border-accent"
        />
      </Form>

      {q && (
        <p className="mt-6 text-sm text-muted" aria-live="polite">
          {items.length} {items.length === 1 ? 'result' : 'results'} for “{q}”
        </p>
      )}

      {q && items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-semibold">Nothing matches “{q}”</p>
          <p className="mt-1 text-sm text-muted">Check the spelling, or search by genre, like “comedy”.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((m) => <MediaCard key={m.id} media={m} />)}
        </div>
      )}
    </main>
  );
}
