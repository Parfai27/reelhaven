import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { loadSeason, type SeasonInfo } from '@/lib/tmdb-sync';

type Params = { params: Promise<{ id: string; season: string }> };

/**
 * Episodes for one season. Seasons the daily sync didn't fetch are loaded from TMDB
 * the first time someone opens them, then served from the database.
 */
export async function GET(_req: NextRequest, { params }: Params) {
  const { id, season } = await params;
  const mediaId = Number(id);
  const seasonNumber = Number(season);
  if (!Number.isInteger(mediaId) || !Number.isInteger(seasonNumber) || seasonNumber < 0) {
    return NextResponse.json({ error: 'Invalid season' }, { status: 400 });
  }

  const media = await prisma.media.findUnique({
    where: { id: mediaId },
    select: { tmdbId: true, type: true, seasons: true },
  });
  if (!media || media.type !== 'SERIES') return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const info = ((media.seasons ?? []) as unknown as SeasonInfo[]).find((s) => s.number === seasonNumber);
  const stored = await prisma.episode.count({ where: { mediaId, seasonNumber } });

  // Only fetch seasons TMDB says exist, and only when we're missing episodes.
  if (media.tmdbId && info && stored < info.episodeCount) {
    try {
      await loadSeason(prisma, mediaId, media.tmdbId, seasonNumber);
    } catch {
      if (stored === 0) return NextResponse.json({ error: 'This season couldn’t be loaded. Try again shortly.' }, { status: 502 });
    }
  }

  const episodes = await prisma.episode.findMany({
    where: { mediaId, seasonNumber },
    orderBy: { episodeNumber: 'asc' },
    include: { _count: { select: { sources: true } } },
  });

  return NextResponse.json(
    {
      episodes: episodes.map((e) => ({
        id: e.id,
        seasonNumber: e.seasonNumber,
        episodeNumber: e.episodeNumber,
        title: e.title,
        overview: e.overview,
        runtime: e.runtime,
        stillUrl: e.stillUrl,
        airDate: e.airDate?.toISOString() ?? null,
        playable: e._count.sources > 0,
      })),
    },
    { headers: { 'Cache-Control': 'public, max-age=300' } }
  );
}
