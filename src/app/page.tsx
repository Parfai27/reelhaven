import Link from 'next/link';
import { Hero } from '@/components/Hero';
import { Row } from '@/components/Row';
import { MediaCard } from '@/components/MediaCard';
import { ContinueWatchingRow } from '@/components/ContinueWatchingRow';
import { NewEpisodesRow } from '@/components/NewEpisodesRow';
import { getHome } from '@/lib/queries';

export default async function HomePage() {
  const { featured, trendingMovies, trendingSeries, anime, cartoons, inCinemas, comingSoon, latest, genreRows } = await getHome();

  if (featured.length === 0 && trendingMovies.length === 0 && trendingSeries.length === 0) {
    return (
      <main className="mx-auto max-w-xl px-6 py-32 text-center">
        <h1 className="font-display text-3xl font-bold">The catalogue is empty</h1>
        <p className="mt-3 text-muted">
          Run <code className="rounded bg-surface-2 px-1.5 py-0.5">npm run db:seed</code> for the open films and{' '}
          <code className="rounded bg-surface-2 px-1.5 py-0.5">npm run sync</code> for current movies and series.
        </p>
        <Link href="/admin" className="mt-6 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink">
          Open admin
        </Link>
      </main>
    );
  }

  return (
    <main>
      {featured.length > 0 && <Hero slides={featured} />}

      <div className={`space-y-12 ${featured.length > 0 ? 'relative -mt-4' : 'pt-8'}`}>
        <ContinueWatchingRow />

        {latest.length > 0 && <NewEpisodesRow episodes={latest} />}

        <Row title="Trending series" href="/browse?type=SERIES">
          {trendingSeries.map((m) => <MediaCard key={m.id} media={m} />)}
        </Row>

        <Row title="Trending movies" href="/browse?type=MOVIE">
          {trendingMovies.map((m) => <MediaCard key={m.id} media={m} />)}
        </Row>

        <Row title="Anime" href="/browse?kind=anime">
          {anime.map((m) => <MediaCard key={m.id} media={m} />)}
        </Row>

        <Row title="Cartoons" href="/browse?kind=cartoon">
          {cartoons.map((m) => <MediaCard key={m.id} media={m} />)}
        </Row>

        <Row title="New in cinemas" href="/browse?type=MOVIE&sort=year">
          {inCinemas.map((m) => <MediaCard key={m.id} media={m} />)}
        </Row>

        <Row title="Coming soon">
          {comingSoon.map((m) => <MediaCard key={m.id} media={m} />)}
        </Row>

        {genreRows.map(({ genre, items }) => (
          <Row key={genre} title={genre} href={`/browse?genre=${encodeURIComponent(genre)}`}>
            {items.map((m) => <MediaCard key={m.id} media={m} />)}
          </Row>
        ))}
      </div>
    </main>
  );
}
