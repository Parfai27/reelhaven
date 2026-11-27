'use client';

import Link from 'next/link';
import { useLibrary } from '@/hooks/useLibrary';
import { dayLabel, episodeCode } from '@/lib/format';
import type { EpisodeCard } from '@/lib/types';
import { PosterArt } from './PosterArt';
import { Row } from './Row';

function Tile({ ep }: { ep: EpisodeCard }) {
  return (
    <Link href={`/title/${ep.show.slug}`} className="group block">
      <span className="relative block aspect-video overflow-hidden rounded-lg bg-surface-2 ring-1 ring-line transition group-hover:ring-accent/70">
        <PosterArt slug={ep.show.slug} title={ep.show.title} src={ep.show.backdropUrl ?? ep.stillUrl} variant="backdrop" sizes="(min-width:1024px) 24vw, 45vw" />
        <span className="absolute left-2 top-2 rounded bg-accent px-1.5 py-0.5 text-[11px] font-bold text-accent-ink">
          {episodeCode(ep.seasonNumber, ep.episodeNumber)}
        </span>
      </span>
      <span className="mt-2.5 block truncate text-sm font-semibold text-ink group-hover:text-accent">{ep.show.title}</span>
      <span className="mt-0.5 block truncate text-xs text-muted">
        {ep.airDate ? `${dayLabel(ep.airDate)}: ` : ''}
        {ep.title}
      </span>
    </Link>
  );
}

/** New episodes; "From shows you follow" first when the viewer follows any. */
export function NewEpisodesRow({ episodes }: { episodes: EpisodeCard[] }) {
  const { follows } = useLibrary();
  const mine = episodes.filter((e) => follows.includes(e.show.id));

  // One tile per show, newest episode only, so a binge-drop doesn't fill the row.
  const perShow = (list: EpisodeCard[]) => {
    const seen = new Set<number>();
    return list.filter((e) => (seen.has(e.show.id) ? false : (seen.add(e.show.id), true)));
  };

  return (
    <>
      {mine.length > 0 && (
        <Row title="New from shows you follow" href="/latest" wide>
          {perShow(mine).map((ep) => <Tile key={ep.id} ep={ep} />)}
        </Row>
      )}
      <Row title="New episodes this week" href="/latest" wide>
        {perShow(episodes).map((ep) => <Tile key={ep.id} ep={ep} />)}
      </Row>
    </>
  );
}
