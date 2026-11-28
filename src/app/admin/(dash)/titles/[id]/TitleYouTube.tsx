'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { YouTubeFinder } from '../../../_components/YouTubeFinder';
import { inputCls } from '../../../_components/styles';

export function TitleYouTube({
  mediaId,
  isSeries,
  episodes,
}: {
  mediaId: number;
  isSeries: boolean;
  episodes: { id: number; s: number; e: number; title: string }[];
}) {
  const router = useRouter();
  const seasons = useMemo(() => [...new Set(episodes.map((e) => e.s))].filter((n) => n > 0), [episodes]);
  const [season, setSeason] = useState(seasons[0] ?? 1);
  const inSeason = episodes.filter((e) => e.s === season);
  const [episodeId, setEpisodeId] = useState<number | null>(inSeason[0]?.id ?? null);

  if (!isSeries) return <YouTubeFinder mediaId={mediaId} onApproved={() => router.refresh()} />;
  if (episodes.length === 0) return <p className="text-sm text-muted">No episodes saved yet. Use “Refresh from TMDB” first.</p>;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="font-medium">Season</span>
          <select
            value={season}
            onChange={(e) => {
              const s = Number(e.target.value);
              setSeason(s);
              setEpisodeId(episodes.find((x) => x.s === s)?.id ?? null);
            }}
            className={`${inputCls} mt-1.5`}
          >
            {seasons.map((n) => <option key={n} value={n}>Season {n}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="font-medium">Episode</span>
          <select value={episodeId ?? ''} onChange={(e) => setEpisodeId(Number(e.target.value))} className={`${inputCls} mt-1.5`}>
            {inSeason.map((e) => <option key={e.id} value={e.id}>{e.e}. {e.title}</option>)}
          </select>
        </label>
      </div>
      {/* key: a fresh finder for each episode */}
      {episodeId && <YouTubeFinder key={episodeId} mediaId={mediaId} episodeId={episodeId} onApproved={() => router.refresh()} />}
    </div>
  );
}
