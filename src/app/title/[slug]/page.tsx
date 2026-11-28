import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSimilar, getTitle } from '@/lib/queries';
import { QUALITY_LABEL, countdown, episodeCode, runtimeLabel, shortDate, statusLabel } from '@/lib/format';
import { FollowButton } from '@/components/FollowButton';
import type { SeasonInfo } from '@/lib/tmdb-sync';
import { PosterArt } from '@/components/PosterArt';
import { PlayButton } from '@/components/PlayButton';
import { SaveButton } from '@/components/SaveButton';
import { Trailer } from '@/components/Trailer';
import { EpisodeList } from '@/components/EpisodeList';
import { Row } from '@/components/Row';
import { Ratings } from '@/components/Ratings';
import { VideoGallery } from '@/components/VideoGallery';
import { WatchFree } from '@/components/WatchFree';
import type { TitleVideo } from '@/lib/enrich';
import { MediaCard } from '@/components/MediaCard';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const media = await getTitle(slug);
  if (!media) return { title: 'Title not found' };
  return {
    title: `${media.title} (${media.releaseYear})`,
    description: media.tagline ?? media.overview?.slice(0, 160),
    openGraph: { title: media.title, description: media.overview ?? undefined, type: 'video.movie' },
  };
}

export default async function TitlePage({ params }: Props) {
  const { slug } = await params;
  const media = await getTitle(slug);
  if (!media) notFound();

  const similar = await getSimilar(media.id, media.genres);
  const isSeries = media.type === 'SERIES';
  const firstPlayable = media.episodes.find((e) => e.sources.length > 0);
  const playable = isSeries ? Boolean(firstPlayable) : media.sources.length > 0;
  const qualities = [...new Set(media.sources.map((s) => QUALITY_LABEL[s.quality]))];
  const status = statusLabel(media.status);
  const today = new Date();
  const nextEp = isSeries ? media.episodes.find((e) => e.airDate && e.airDate > today) : undefined;

  const facts = [
    { label: isSeries ? 'First aired' : 'Released', value: shortDate(media.releaseDate) ?? String(media.releaseYear) },
    { label: 'Status', value: status },
    {
      label: 'Next episode',
      value: nextEp?.airDate
        ? `${episodeCode(nextEp.seasonNumber, nextEp.episodeNumber)} airs ${countdown(nextEp.airDate)}`
        : media.nextAirDate
          ? `Airs ${countdown(media.nextAirDate)}`
          : null,
    },
    { label: 'Runtime', value: isSeries ? (media.runtime ? `About ${media.runtime} min an episode` : null) : runtimeLabel(media.runtime) },
    { label: 'Age rating', value: media.rated },
    { label: 'Director', value: media.director },
    { label: 'Starring', value: media.cast.length ? media.cast.join(', ') : null },
    { label: 'Awards', value: media.awards },
    { label: 'Language', value: media.language },
    { label: 'Country', value: media.country },
    { label: 'Picture', value: qualities.join(', ') || null },
    { label: 'Licence', value: media.sources[0]?.license ?? null },
  ].filter((f) => f.value);

  return (
    <main>
      <section className="relative -mt-16 overflow-hidden">
        <div className="absolute inset-0 h-[70svh]">
          <PosterArt slug={media.slug} title={media.title} src={media.backdropUrl} variant="backdrop" priority sizes="100vw" />
          <div className="scrim-bottom absolute inset-0" />
          <div className="scrim-left absolute inset-0 hidden md:block" />
        </div>

        <div className="relative grid gap-8 px-4 pb-6 pt-[30svh] sm:px-8 md:grid-cols-[220px_minmax(0,1fr)] md:items-end md:pt-[34svh] lg:grid-cols-[260px_minmax(0,1fr)] lg:px-12">
          <div className="relative hidden aspect-[2/3] overflow-hidden rounded-xl shadow-2xl shadow-black/40 ring-1 ring-line md:block">
            <PosterArt slug={media.slug} title={media.title} year={media.releaseYear} src={media.posterUrl} sizes="260px" />
          </div>

          <div className="hero-rise min-w-0 max-w-3xl">
            <p className="text-sm font-medium text-ink-soft">
              {[isSeries ? 'Series' : 'Film', ...media.genres].join(', ')}
              {status && <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-xs text-ink">{status}</span>}
            </p>
            <h1
              className="mt-2 font-display text-[clamp(2.5rem,7vw,5.5rem)] font-extrabold leading-[0.9] tracking-[-0.04em]"
              style={{ fontStretch: '78%' }}
            >
              {media.title}
            </h1>
            {media.tagline && <p className="mt-4 text-lg text-ink-soft">{media.tagline}</p>}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {playable ? (
                <PlayButton
                  mediaId={media.id}
                  slug={media.slug}
                  first={firstPlayable ? { season: firstPlayable.seasonNumber, episode: firstPlayable.episodeNumber } : undefined}
                />
              ) : null}
              {isSeries && <FollowButton id={media.id} title={media.title} />}
              <SaveButton id={media.id} title={media.title} variant="button" />
              {media.trailerKey && <Trailer youtubeKey={media.trailerKey} title={media.title} />}
            </div>

            {!playable && (
              <div className="mt-4">
                <WatchFree sources={media.freeSources} compact />
              </div>
            )}

            <div className="mt-5">
              <Ratings ratings={media.ratings} tmdbScore={media.rating} />
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-12 px-4 pt-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:px-12">
        <div className="min-w-0 max-w-[68ch] space-y-12">
          {media.overview && (
            <section aria-labelledby="story">
              <h2 id="story" className="font-display text-2xl font-bold tracking-tight">The story</h2>
              <p className="mt-3 text-base leading-[1.75] text-ink-soft">{media.overview}</p>
              {media.credit && <p className="mt-4 text-sm text-muted">{media.credit}</p>}
            </section>
          )}

          {!playable && Array.isArray(media.freeSources) && media.freeSources.length > 0 && (
            <section aria-labelledby="free" className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5">
              <h2 id="free" className="font-display text-xl font-bold tracking-tight">Watch it free</h2>
              <p className="mb-4 mt-1 text-sm text-muted">Free with ads on a legal streaming service.</p>
              <WatchFree sources={media.freeSources} />
            </section>
          )}

          <VideoGallery videos={(Array.isArray(media.videos) ? media.videos : []) as unknown as TitleVideo[]} />

          {isSeries && (media.episodes.length > 0 || Array.isArray(media.seasons)) && (
            <EpisodeList
              mediaId={media.id}
              slug={media.slug}
              now={today.getTime()}
              seasons={((media.seasons ?? []) as unknown as SeasonInfo[]).map(({ number, name, episodeCount, airDate }) => ({ number, name, episodeCount, airDate }))}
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
          )}
        </div>

        <aside className="min-w-0 space-y-6">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl border border-line bg-surface p-5 text-sm lg:grid-cols-1">
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="text-muted">{f.label}</dt>
                <dd className="mt-0.5 font-medium text-ink">{f.value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>

      {similar.length > 0 && (
        <div className="mt-16">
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
