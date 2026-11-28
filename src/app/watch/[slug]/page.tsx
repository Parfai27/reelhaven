import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, Star } from 'lucide-react';
import { getSimilar, getTitle } from '@/lib/queries';
import { episodeCode, runtimeLabel, shortDate } from '@/lib/format';
import type { SeasonInfo } from '@/lib/tmdb-sync';
import { WatchView } from '@/components/WatchView';
import { WatchFree } from '@/components/WatchFree';
import { SaveButton } from '@/components/SaveButton';
import { FollowButton } from '@/components/FollowButton';
import { EpisodeList } from '@/components/EpisodeList';
import { Row } from '@/components/Row';
import { MediaCard } from '@/components/MediaCard';

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ s?: string; e?: string }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const media = await getTitle(slug);
  if (!media) return { title: 'Not found' };
  const code = sp.s && sp.e ? ` ${episodeCode(Number(sp.s), Number(sp.e))}` : '';
  return { title: `Watch ${media.title}${code}`, robots: { index: false } };
}

export default async function WatchPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const media = await getTitle(slug);
  if (!media) notFound();

  const isSeries = media.type === 'SERIES';
  const playableEps = media.episodes.filter((e) => e.sources.length > 0);
  let episode: (typeof media.episodes)[number] | undefined;

  if (isSeries) {
    const s = Number(sp.s);
    const e = Number(sp.e);
    episode = media.episodes.find((x) => x.seasonNumber === s && x.episodeNumber === e) ?? playableEps[0] ?? media.episodes[0];
  }

  const sources = media.sources
    .filter((src) => (episode ? src.episodeId === episode.id : src.episodeId === null))
    .map((src) => ({
      id: src.id,
      server: src.server,
      priority: src.priority,
      provider: src.provider,
      quality: src.quality,
      streamUrl: src.streamUrl,
      subtitlesUrl: src.subtitlesUrl,
    }));

  const idx = episode ? playableEps.findIndex((x) => x.id === episode!.id) : -1;
  const nextEp = idx >= 0 ? playableEps[idx + 1] : undefined;
  const similar = await getSimilar(media.id, media.genres);
  const today = new Date();

  const meta = [
    episode ? episodeCode(episode.seasonNumber, episode.episodeNumber) : null,
    episode?.airDate ? shortDate(episode.airDate) : media.releaseYear,
    runtimeLabel(episode?.runtime ?? media.runtime),
    media.genres.slice(0, 3).join(', '),
  ].filter(Boolean);

  return (
    <main className="px-4 pt-4 sm:px-8 lg:px-12">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-muted">
        <Link href="/" className="hover:text-ink">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href={`/browse?type=${media.type}`} className="hover:text-ink">{isSeries ? 'Series' : 'Movies'}</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href={`/title/${media.slug}`} className="truncate hover:text-ink">{media.title}</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-ink-soft">Watch</span>
      </nav>

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          <WatchView
            media={{
              id: media.id,
              slug: media.slug,
              title: media.title,
              releaseYear: media.releaseYear,
              posterUrl: media.posterUrl,
              backdropUrl: media.backdropUrl,
            }}
            episode={episode ? { season: episode.seasonNumber, episode: episode.episodeNumber, title: episode.title } : null}
            next={nextEp ? { season: nextEp.seasonNumber, episode: nextEp.episodeNumber, title: nextEp.title } : null}
            sources={sources}
          />

          {sources.length === 0 && <WatchFree sources={media.freeSources} />}

          <section aria-labelledby="now-playing" className="max-w-[72ch]">
            <p className="text-sm font-medium text-ink-soft">{meta.join('  ·  ')}</p>
            <h1 id="now-playing" className="mt-2 font-display text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl" style={{ fontStretch: '85%' }}>
              {media.title}
              {episode && <span className="block text-xl font-bold text-ink-soft sm:text-2xl">{episode.title}</span>}
            </h1>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <SaveButton id={media.id} title={media.title} variant="button" />
              {isSeries && <FollowButton id={media.id} title={media.title} />}
              {media.rating > 0 && (
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-star">
                  <Star className="h-4 w-4 fill-current" /> {media.rating.toFixed(1)}
                </span>
              )}
              <Link href={`/title/${media.slug}`} className="text-sm font-medium text-accent hover:underline">
                Full details
              </Link>
            </div>

            {(episode?.overview || media.overview) && (
              <p className="mt-5 text-base leading-[1.75] text-ink-soft">{episode?.overview || media.overview}</p>
            )}
            {media.credit && <p className="mt-3 text-sm text-muted">{media.credit}</p>}
          </section>
        </div>

        {isSeries && (media.episodes.length > 0 || Array.isArray(media.seasons)) && (
          <aside className="min-w-0 xl:max-h-[calc(100svh-6rem)] xl:overflow-y-auto xl:pr-1">
            <EpisodeList
              mediaId={media.id}
              slug={media.slug}
              now={today.getTime()}
              compact
              seasons={((media.seasons ?? []) as unknown as SeasonInfo[]).map(({ number, name, episodeCount, airDate }) => ({
                number,
                name,
                episodeCount,
                airDate,
              }))}
              episodes={media.episodes.map((e) => ({
                id: e.id,
                seasonNumber: e.seasonNumber,
                episodeNumber: e.episodeNumber,
                title: e.title,
                overview: e.overview,
                runtime: e.runtime,
                stillUrl: e.stillUrl,
                airDate: e.airDate?.toISOString() ?? null,
                playable: e.sources.length > 0,
              }))}
            />
          </aside>
        )}
      </div>

      {similar.length > 0 && (
        <div className="-mx-4 mt-16 sm:-mx-8 lg:-mx-12">
          <Row title="More like this">
            {similar.map((m) => (
              <MediaCard key={m.id} media={m} />
            ))}
          </Row>
        </div>
      )}
    </main>
  );
}
