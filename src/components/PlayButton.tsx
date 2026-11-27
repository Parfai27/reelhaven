'use client';

import Link from 'next/link';
import { Play, RotateCcw } from 'lucide-react';
import { useLibrary } from '@/hooks/useLibrary';
import { episodeCode } from '@/lib/format';

interface Props {
  mediaId: number;
  slug: string;
  first?: { season: number; episode: number };
}

/** "Play", or "Resume S01E02" when this browser has progress for the title. */
export function PlayButton({ mediaId, slug, first }: Props) {
  const { progress } = useLibrary();
  const saved = progress[mediaId];
  const resuming = saved && saved.percentage < 97 && saved.timestamp > 10;

  const season = resuming ? saved.season : first?.season;
  const episode = resuming ? saved.episode : first?.episode;
  const href = `/watch/${slug}${season && episode ? `?s=${season}&e=${episode}` : ''}`;
  const code = episodeCode(season, episode);

  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110"
    >
      {resuming ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
      {resuming ? `Resume${code ? ` ${code}` : ''}` : code ? `Play ${code}` : 'Play'}
    </Link>
  );
}
