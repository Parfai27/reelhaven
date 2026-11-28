import Link from 'next/link';
import { Star } from 'lucide-react';
import type { CardMedia } from '@/lib/types';
import { runtimeLabel } from '@/lib/format';
import { PosterArt } from './PosterArt';
import { SaveButton } from './SaveButton';

export function MediaCard({ media, priority }: { media: CardMedia; priority?: boolean }) {
  const meta = [
    media.releaseYear,
    media.type === 'SERIES' ? 'Series' : runtimeLabel(media.runtime),
  ].filter(Boolean);

  return (
    <article className="group relative">
      <Link
        href={`/title/${media.slug}`}
        className="relative block aspect-[2/3] overflow-hidden rounded-lg bg-surface-2 ring-1 ring-line transition duration-300 group-hover:ring-accent/70"
      >
        <PosterArt
          slug={media.slug}
          title={media.title}
          year={media.releaseYear}
          src={media.posterUrl}
          priority={priority}
          className="transition duration-500 group-hover:scale-[1.04]"
        />

        <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1">
          {media.playable ? (
            <span className="rounded bg-accent px-1.5 py-0.5 text-[11px] font-bold text-accent-ink">Play</span>
          ) : media.freeOn ? (
            <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[11px] font-bold text-white">Free on {media.freeOn}</span>
          ) : null}
          {media.newEpisodes > 0 && (
            <span className="rounded bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-accent-ink">
              {media.newEpisodes} new
            </span>
          )}
          {media.has4k && (
            <span className="rounded bg-black/60 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300 backdrop-blur-sm">
              4K
            </span>
          )}
        </div>
      </Link>

      <div className="absolute right-2 top-2">
        <SaveButton id={media.id} title={media.title} />
      </div>

      <Link href={`/title/${media.slug}`} className="mt-2.5 block">
        <h3 className="truncate text-sm font-semibold text-ink group-hover:text-accent">
          {media.title}
        </h3>
        <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
          <span>{meta.join(', ')}</span>
          {media.imdbScore ? (
            <span className="rounded bg-[#f5c518] px-1 text-[10px] font-extrabold leading-4 text-black" title="IMDb rating">
              IMDb {media.imdbScore.toFixed(1)}
            </span>
          ) : media.rating > 0 ? (
            <span className="inline-flex items-center gap-0.5 text-star">
              <Star className="h-3 w-3 fill-current" />
              {media.rating.toFixed(1)}
            </span>
          ) : null}
        </p>
      </Link>
    </article>
  );
}

export function MediaCardSkeleton() {
  return (
    <div>
      <div className="skeleton aspect-[2/3] rounded-lg" />
      <div className="skeleton mt-2.5 h-3.5 w-3/4 rounded" />
      <div className="skeleton mt-1.5 h-3 w-1/2 rounded" />
    </div>
  );
}
