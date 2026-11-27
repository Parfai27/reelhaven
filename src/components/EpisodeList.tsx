'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { useLibrary } from '@/hooks/useLibrary';
import { countdown, runtimeLabel, shortDate } from '@/lib/format';
import { PosterArt } from './PosterArt';

export interface EpisodeItem {
  id: number;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  overview: string | null;
  runtime: number | null;
  stillUrl: string | null;
  airDate: string | null;
  playable: boolean;
}

export interface SeasonTab {
  number: number;
  name: string;
  episodeCount: number;
  airDate: string | null;
}

function group(episodes: EpisodeItem[]) {
  const map: Record<number, EpisodeItem[]> = {};
  for (const e of episodes) (map[e.seasonNumber] ??= []).push(e);
  return map;
}

export function EpisodeList({
  mediaId,
  slug,
  episodes,
  seasons: seasonInfo,
  now,
  compact = false,
}: {
  mediaId: number;
  slug: string;
  episodes: EpisodeItem[];
  seasons: SeasonTab[];
  now: number;
  /** Narrow sidebar layout on the watch page. */
  compact?: boolean;
}) {
  const { progress } = useLibrary();
  const saved = progress[mediaId];
  const [loaded, setLoaded] = useState<Record<number, EpisodeItem[]>>(() => group(episodes));
  const [loading, setLoading] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // TMDB's season list when we have it; otherwise whatever seasons are stored.
  const seasons: SeasonTab[] = useMemo(() => {
    if (seasonInfo.length) return seasonInfo;
    return Object.keys(group(episodes))
      .map(Number)
      .sort((a, b) => a - b)
      .map((n) => ({ number: n, name: n === 0 ? 'Specials' : `Season ${n}`, episodeCount: 0, airDate: null }));
  }, [seasonInfo, episodes]);

  // Open on the season you were watching, else the newest season that has aired.
  const defaultSeason = useMemo(() => {
    const aired = seasons.filter((s) => s.number > 0 && (!s.airDate || new Date(s.airDate).getTime() <= now));
    return (aired.at(-1) ?? seasons.at(-1))?.number ?? 1;
  }, [seasons, now]);
  const [picked, setPicked] = useState<number | null>(null);
  const season = picked ?? saved?.season ?? defaultSeason;
  const list = loaded[season] ?? [];
  const info = seasons.find((s) => s.number === season);

  const choose = async (n: number) => {
    setPicked(n);
    setError(null);
    const have = loaded[n]?.length ?? 0;
    const expected = seasons.find((s) => s.number === n)?.episodeCount ?? 0;
    if (have > 0 && have >= expected) return;
    setLoading(n);
    try {
      const res = await fetch(`/api/media/${mediaId}/seasons/${n}`);
      const data = (await res.json()) as { episodes?: EpisodeItem[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'This season couldn’t be loaded.');
      setLoaded((prev) => ({ ...prev, [n]: data.episodes ?? [] }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading((cur) => (cur === n ? null : cur));
    }
  };

  // Keep the selected season tab visible in the scrolling row (e.g. Season 23 of 23).
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = tabsRef.current;
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row && tab) row.scrollTo({ left: tab.offsetLeft - row.clientWidth / 2 + tab.clientWidth / 2, behavior: 'smooth' });
  }, [season]);

  // A saved season from Continue watching may not be loaded yet.
  const needsLoad = !loaded[season] && loading !== season && !error;

  return (
    <section aria-labelledby="episodes">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="episodes" className="font-display text-2xl font-bold tracking-tight">Episodes</h2>
        {info && (
          <p className="text-sm text-muted">
            {[info.airDate?.slice(0, 4), info.episodeCount ? `${info.episodeCount} episodes` : null].filter(Boolean).join(', ')}
          </p>
        )}
      </div>

      {seasons.length > 1 && (
        <div ref={tabsRef} role="tablist" aria-label="Seasons" className="no-scrollbar relative -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
          {seasons.map((s) => (
            <button
              key={s.number}
              role="tab"
              aria-selected={s.number === season}
              onClick={() => choose(s.number)}
              className={`h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-medium transition ${
                s.number === season ? 'bg-ink text-bg' : 'border border-line bg-surface text-ink-soft hover:text-ink'
              }`}
            >
              {s.number === 0 ? 'Specials' : `Season ${s.number}`}
            </button>
          ))}
        </div>
      )}

      {needsLoad && (
        <button onClick={() => choose(season)} className="mt-5 text-sm font-medium text-accent hover:underline">
          Show episodes of season {season}
        </button>
      )}
      {loading === season && (
        <ol className="mt-5 space-y-3" aria-busy>
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </ol>
      )}
      {error && picked === season && (
        <p className="mt-5 rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          {error}{' '}
          <button onClick={() => choose(season)} className="font-medium text-accent hover:underline">Try again</button>
        </p>
      )}

      {loading !== season && list.length > 0 && (      <ol className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {list.map((ep) => {
          const current = saved?.season === ep.seasonNumber && saved?.episode === ep.episodeNumber;
          const upcoming = ep.airDate ? new Date(ep.airDate).getTime() > now : false;
          const isNew = ep.airDate ? !upcoming && now - new Date(ep.airDate).getTime() < 7 * 864e5 : false;
          const when = ep.airDate ? (upcoming ? `Airs ${countdown(ep.airDate)}` : `Aired ${shortDate(ep.airDate)}`) : null;

          const body = (
            <>
              <span className="w-7 shrink-0 text-center font-display text-xl font-bold text-muted">{ep.episodeNumber}</span>
              <span className={`relative aspect-video shrink-0 overflow-hidden rounded-md bg-surface-2 ${compact ? 'w-28' : 'w-32 sm:w-44'}`}>
                <PosterArt slug={`${slug}-${ep.seasonNumber}-${ep.episodeNumber}`} title={ep.title} src={ep.stillUrl} variant="backdrop" sizes="176px" />
                {ep.playable && (
                  <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100">
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-white/90 text-black">
                      <Play className="h-4 w-4 translate-x-px fill-current" />
                    </span>
                  </span>
                )}
                {current && (
                  <span className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
                    <span className="block h-full bg-accent" style={{ width: `${saved.percentage}%` }} />
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-semibold text-ink">
                    {ep.title}
                    {isNew && <span className="ml-2 rounded bg-accent px-1.5 py-0.5 align-middle text-[10px] font-bold text-accent-ink">NEW</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{runtimeLabel(ep.runtime)}</span>
                </span>
                {ep.overview && !upcoming && !compact && (
                  <span className="mt-1 line-clamp-2 block text-sm leading-relaxed text-muted">{ep.overview}</span>
                )}
                {when && <span className={`mt-1 block text-xs font-medium ${upcoming ? 'text-accent' : 'text-muted'}`}>{when}</span>}
              </span>
            </>
          );

          return (
            <li key={ep.id}>
              {ep.playable ? (
                <Link
                  href={`/watch/${slug}?s=${ep.seasonNumber}&e=${ep.episodeNumber}`}
                  className={`group flex items-center gap-4 p-3 transition hover:bg-surface-2 sm:p-4 ${current ? 'bg-surface-2' : ''}`}
                >
                  {body}
                </Link>
              ) : (
                <div className={`flex items-center gap-4 p-3 sm:p-4 ${upcoming ? 'opacity-70' : ''}`}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
      )}
    </section>
  );
}
