'use client';

import Link from 'next/link';
import { Play, X } from 'lucide-react';
import { useLibrary } from '@/hooks/useLibrary';
import { episodeCode } from '@/lib/format';
import { PosterArt } from './PosterArt';
import { Row } from './Row';

function minutesLeft(timestamp: number, duration: number) {
  const m = Math.max(1, Math.round((duration - timestamp) / 60));
  return `${m} min left`;
}

export function ContinueTile({
  entry,
  onRemove,
}: {
  entry: ReturnType<typeof useLibrary>['continueWatching'][number];
  onRemove: (id: number) => void;
}) {
  const code = episodeCode(entry.season, entry.episode);
  const href = `/watch/${entry.slug}${entry.season ? `?s=${entry.season}&e=${entry.episode}` : ''}`;

  return (
    <article className="group relative">
      <Link href={href} className="relative block aspect-video overflow-hidden rounded-lg bg-surface-2 ring-1 ring-line transition group-hover:ring-accent/70">
        <PosterArt slug={entry.slug} title={entry.title} src={entry.backdropUrl} variant="backdrop" sizes="(min-width:1024px) 24vw, 45vw" />
        <div className="absolute inset-0 grid place-items-center bg-black/0 transition group-hover:bg-black/30">
          <span className="grid h-12 w-12 scale-90 place-items-center rounded-full bg-white/90 text-black opacity-0 transition group-hover:scale-100 group-hover:opacity-100">
            <Play className="h-5 w-5 translate-x-px fill-current" />
          </span>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
          <div className="h-full bg-accent" style={{ width: `${entry.percentage}%` }} />
        </div>
      </Link>
      <button
        type="button"
        onClick={() => onRemove(entry.mediaId)}
        aria-label={`Remove ${entry.title} from Continue watching`}
        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white opacity-0 transition hover:bg-black/80 focus-visible:opacity-100 group-hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <Link href={href} className="mt-2.5 block">
        <h3 className="truncate text-sm font-semibold text-ink">{entry.title}</h3>
        <p className="mt-0.5 text-xs text-muted">
          {code ? `${code}, ` : ''}
          {minutesLeft(entry.timestamp, entry.duration)}
        </p>
      </Link>
    </article>
  );
}

export function ContinueWatchingRow() {
  const { continueWatching, removeProgress } = useLibrary();
  if (continueWatching.length === 0) return null;
  return (
    <Row title="Continue watching" href="/my-list" wide>
      {continueWatching.map((entry) => (
        <ContinueTile key={entry.mediaId} entry={entry} onRemove={removeProgress} />
      ))}
    </Row>
  );
}
