import type { Metadata } from 'next';
import { createLoader } from 'nuqs/server';
import { BrowseFilters } from '@/components/BrowseFilters';
import { browseParsers } from '@/lib/browseParams';
import { MediaCard } from '@/components/MediaCard';
import { browse, getFacets } from '@/lib/queries';

const load = createLoader(browseParsers);

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = load(await searchParams);
  const what = f.kind === 'anime' ? 'Anime' : f.kind === 'cartoon' ? 'Cartoons' : f.type === 'SERIES' ? 'Series' : f.type === 'MOVIE' ? 'Movies' : 'Browse';
  return { title: f.genre ? `${f.genre} ${what.toLowerCase()}` : what };
}

export default async function BrowsePage({ searchParams }: Props) {
  const f = load(await searchParams);
  const [items, facets] = await Promise.all([
    browse({
      type: f.type ?? undefined,
      genre: f.genre ?? undefined,
      language: f.language ?? undefined,
      decade: f.decade ?? undefined,
      quality: f.quality ?? undefined,
      complete: f.complete ?? undefined,
      status: f.status ?? undefined,
      kind: f.kind ?? undefined,
      sort: f.sort,
    }),
    getFacets(),
  ]);

  const heading =
    f.kind === 'anime' ? 'Anime' : f.kind === 'cartoon' ? 'Cartoons' : f.type === 'SERIES' ? 'Series' : f.type === 'MOVIE' ? 'Movies' : 'Browse everything';

  return (
    <main className="px-4 pt-6 sm:px-8 lg:px-12">
      <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl" style={{ fontStretch: '85%' }}>
        {heading}
      </h1>

      <div className="mt-6">
        <BrowseFilters {...facets} count={items.length} />
      </div>

      {items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-semibold">No titles match these filters</p>
          <p className="mt-1 text-sm text-muted">Remove a filter or pick another genre.</p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((m, i) => (
            <MediaCard key={m.id} media={m} priority={i < 6} />
          ))}
        </div>
      )}
    </main>
  );
}
