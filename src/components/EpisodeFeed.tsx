'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { useLibrary } from '@/hooks/useLibrary';
import { dayLabel, episodeCode } from '@/lib/format';
import type { EpisodeCard } from '@/lib/types';
import { PosterArt } from './PosterArt';

export function EpisodeTile({ ep, following }: { ep: EpisodeCard; following?: boolean }) {
  return (
    <Link href={`/title/${ep.show.slug}`} className="group flex gap-3 rounded-xl p-2 transition hover:bg-surface-2">
      <span className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-lg bg-surface-2 ring-1 ring-line sm:w-40">
        <PosterArt slug={ep.show.slug} title={ep.show.title} src={ep.stillUrl ?? ep.show.backdropUrl} variant="backdrop" sizes="160px" />
      </span>
      <span className="min-w-0 py-0.5">
        <span className="flex items-center gap-1.5 truncate font-semibold text-ink group-hover:text-accent">
          {following && <BellRing className="h-3.5 w-3.5 shrink-0 text-accent" aria-label="Following" />}
          <span className="truncate">{ep.show.title}</span>
        </span>
        <span className="mt-0.5 block text-sm text-ink-soft">{episodeCode(ep.seasonNumber, ep.episodeNumber)}</span>
        <span className="mt-0.5 line-clamp-1 block text-sm text-muted">{ep.title}</span>
      </span>
    </Link>
  );
}

export function EpisodeFeed({ episodes, empty }: { episodes: EpisodeCard[]; empty: string }) {
  const { follows } = useLibrary();
  const [onlyFollowing, setOnlyFollowing] = useState(false);

  const shown = onlyFollowing ? episodes.filter((e) => follows.includes(e.show.id)) : episodes;
  const groups = new Map<string, EpisodeCard[]>();
  for (const ep of shown) {
    const label = ep.airDate ? dayLabel(ep.airDate) : 'Date to be announced';
    groups.set(label, [...(groups.get(label) ?? []), ep]);
  }

  return (
    <>
      <div className="mt-6 flex items-center gap-2">
        {[
          { on: !onlyFollowing, label: 'All shows', set: false },
          { on: onlyFollowing, label: `Shows I follow (${follows.length})`, set: true },
        ].map((c) => (
          <button
            key={c.label}
            onClick={() => setOnlyFollowing(c.set)}
            className={`h-9 rounded-full px-4 text-sm font-medium transition ${
              c.on ? 'bg-ink text-bg' : 'border border-line bg-surface text-ink-soft hover:text-ink'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-semibold">{onlyFollowing ? 'Nothing from shows you follow' : empty}</p>
          {onlyFollowing && (
            <p className="mt-1 text-sm text-muted">Open any series and press Follow to see its episodes here.</p>
          )}
        </div>
      ) : (
        <div className="mt-8 space-y-10">
          {[...groups.entries()].map(([label, eps]) => (
            <section key={label} aria-label={label}>
              <h2 className="sticky top-16 z-10 -mx-2 bg-bg/90 px-2 py-2 font-display text-xl font-bold tracking-tight backdrop-blur">
                {label} <span className="text-base font-medium text-muted">{eps.length}</span>
              </h2>
              <div className="mt-2 grid gap-1 sm:grid-cols-2 xl:grid-cols-3">
                {eps.map((ep) => (
                  <EpisodeTile key={ep.id} ep={ep} following={follows.includes(ep.show.id)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
