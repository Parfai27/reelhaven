import 'server-only';
import { connection } from 'next/server';
import { prisma } from './prisma';
import type { Prisma } from '@/generated/prisma/client';
import type { CardMedia, EpisodeCard } from './types';
import type { TitleVideo } from './enrich';

const cardSelect = {
  id: true,
  slug: true,
  title: true,
  type: true,
  releaseYear: true,
  rating: true,
  runtime: true,
  posterUrl: true,
  backdropUrl: true,
  genres: true,
  newEpisodes: true,
  isComplete: true,
  status: true,
  ratings: true,
  freeSources: true,
  sources: { select: { quality: true } },
} satisfies Prisma.MediaSelect;

type CardRow = Prisma.MediaGetPayload<{ select: typeof cardSelect }>;

export function toCard(m: CardRow): CardMedia {
  const { sources, ratings, freeSources, ...rest } = m;
  const imdb = (ratings as { imdb?: { score: number } } | null)?.imdb?.score ?? null;
  const free = Array.isArray(freeSources) ? (freeSources as { name: string }[])[0]?.name ?? null : null;
  return {
    ...rest,
    imdbScore: imdb,
    freeOn: free,
    has4k: sources.some((s) => s.quality === 'UHD_4K'),
    playable: sources.length > 0,
  };
}

/** Anime: Japanese animation. Cartoons: all other animation. */
export const ANIME = { genres: { has: 'Animation' }, language: 'Japanese' } satisfies Prisma.MediaWhereInput;
export const CARTOON = { genres: { has: 'Animation' }, NOT: { language: 'Japanese' } } satisfies Prisma.MediaWhereInput;

async function cards(args: Omit<Prisma.MediaFindManyArgs, 'select'>) {
  await connection();
  const rows = await prisma.media.findMany({ ...args, select: cardSelect });
  return rows.map(toCard);
}

export async function getHome() {
  await connection();
  const now = new Date();
  const [pinned, autoBanner, trendingMovies, trendingSeries, anime, cartoons, inCinemas, comingSoon, latest, all] = await Promise.all([
    // Banner: titles an admin pinned come first…
    prisma.media.findMany({
      where: { isFeatured: true, backdropUrl: { not: null } },
      orderBy: { updatedAt: 'desc' },
      take: 8,
      include: { sources: { select: { quality: true } } },
    }),
    // …then the most popular recent releases, plus series with episodes out this week.
    prisma.media.findMany({
      where: {
        backdropUrl: { not: null },
        credit: null,
        isTrending: true,
        OR: [
          { releaseDate: { gte: new Date(now.getTime() - 180 * 864e5), lte: now } },
          { type: 'SERIES', newEpisodes: { gt: 0 } },
        ],
      },
      orderBy: { popularity: 'desc' },
      take: 8,
      include: { sources: { select: { quality: true } } },
    }),
    cards({ where: { type: 'MOVIE', isTrending: true, credit: null }, orderBy: { popularity: 'desc' }, take: 20 }),
    cards({ where: { type: 'SERIES', isTrending: true, credit: null }, orderBy: { popularity: 'desc' }, take: 20 }),
    cards({ where: ANIME, orderBy: { popularity: 'desc' }, take: 20 }),
    cards({ where: { ...CARTOON, credit: null }, orderBy: { popularity: 'desc' }, take: 20 }),
    cards({
      where: { type: 'MOVIE', releaseDate: { gte: new Date(now.getTime() - 60 * 864e5), lte: now } },
      orderBy: { popularity: 'desc' },
      take: 20,
    }),
    cards({ where: { type: 'MOVIE', releaseDate: { gt: now } }, orderBy: { releaseDate: 'asc' }, take: 20 }),
    getLatestEpisodes(7, 150),
    prisma.media.findMany({ select: { genres: true } }),
  ]);

  // Genre rows: the genres with the most titles, at least 3 titles each.
  const counts = new Map<string, number>();
  all.forEach((m) => m.genres.forEach((g) => counts.set(g, (counts.get(g) ?? 0) + 1)));
  const topGenres = [...counts.entries()]
    .filter(([g, n]) => n >= 3 && g !== 'Animation') // Anime and Cartoons already have rows
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([g]) => g);

  const genreRows = await Promise.all(
    topGenres.map(async (genre) => ({
      genre,
      items: await cards({ where: { genres: { has: genre } }, orderBy: { popularity: 'desc' }, take: 20 }),
    }))
  );

  const featured = [...pinned, ...autoBanner.filter((m) => !pinned.some((p) => p.id === m.id))].slice(0, 8);
  const trailers = await getLatestTrailers(16);
  return { featured, trendingMovies, trendingSeries, anime, cartoons, inCinemas, comingSoon, latest, genreRows, trailers };
}

const episodeInclude = {
  media: { select: { id: true, slug: true, title: true, posterUrl: true, backdropUrl: true, status: true } },
} satisfies Prisma.EpisodeInclude;

function toEpisodeCard(e: Prisma.EpisodeGetPayload<{ include: typeof episodeInclude }>): EpisodeCard {
  return {
    id: e.id,
    seasonNumber: e.seasonNumber,
    episodeNumber: e.episodeNumber,
    title: e.title,
    airDate: e.airDate?.toISOString() ?? null,
    stillUrl: e.stillUrl,
    show: e.media,
  };
}

/** Episodes that aired in the last `days` days, newest first. */
export async function getLatestEpisodes(days = 14, take = 200) {
  await connection();
  const now = new Date();
  const rows = await prisma.episode.findMany({
    where: { airDate: { gte: new Date(now.getTime() - days * 864e5), lte: now } },
    include: episodeInclude,
    orderBy: [{ airDate: 'desc' }, { media: { popularity: 'desc' } }],
    take,
  });
  return rows.map(toEpisodeCard);
}

/** Episodes airing from today for the next `days` days. */
export async function getSchedule(days = 14) {
  await connection();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const rows = await prisma.episode.findMany({
    where: { airDate: { gte: today, lt: new Date(today.getTime() + days * 864e5) } },
    include: episodeInclude,
    orderBy: [{ airDate: 'asc' }, { media: { popularity: 'desc' } }],
    take: 500,
  });
  return rows.map(toEpisodeCard);
}

export async function getShowsAZ() {
  await connection();
  return prisma.media.findMany({
    where: { type: 'SERIES' },
    select: { id: true, slug: true, title: true, releaseYear: true, status: true, newEpisodes: true },
    orderBy: { title: 'asc' },
  });
}

export interface BrowseFilters {
  q?: string;
  type?: 'MOVIE' | 'SERIES';
  genre?: string;
  language?: string;
  decade?: number;
  quality?: '4k';
  complete?: boolean;
  status?: 'running' | 'ended';
  kind?: 'anime' | 'cartoon';
  sort?: 'popular' | 'new' | 'rating' | 'az' | 'year';
}

export async function browse(f: BrowseFilters) {
  const where: Prisma.MediaWhereInput = {
    ...(f.q && {
      OR: [
        { title: { contains: f.q, mode: 'insensitive' } },
        { overview: { contains: f.q, mode: 'insensitive' } },
        { genres: { has: f.q.charAt(0).toUpperCase() + f.q.slice(1).toLowerCase() } },
      ],
    }),
    ...(f.type && { type: f.type }),
    ...(f.genre && { genres: { has: f.genre } }),
    ...(f.language && { language: { equals: f.language, mode: 'insensitive' } }),
    ...(f.decade && { releaseYear: { gte: f.decade, lt: f.decade + 10 } }),
    ...(f.quality === '4k' && { sources: { some: { quality: 'UHD_4K' } } }),
    ...(f.complete && { isComplete: true }),
    ...(f.kind === 'anime' && ANIME),
    ...(f.kind === 'cartoon' && { AND: [CARTOON] }),
    ...(f.status === 'running' && { status: { in: ['Returning Series', 'In Production'] } }),
    ...(f.status === 'ended' && { status: { in: ['Ended', 'Canceled'] } }),
  };

  const orderBy: Prisma.MediaOrderByWithRelationInput =
    f.sort === 'popular'
      ? { popularity: 'desc' }
      : f.sort === 'rating'
      ? { rating: 'desc' }
      : f.sort === 'az'
        ? { title: 'asc' }
        : f.sort === 'year'
          ? { releaseYear: 'desc' }
          : { createdAt: 'desc' };

  return cards({ where, orderBy, take: 96 });
}

export async function getFacets() {
  await connection();
  const rows = await prisma.media.findMany({ select: { genres: true, language: true, releaseYear: true } });
  const genres = [...new Set(rows.flatMap((r) => r.genres))].sort();
  const languages = [...new Set(rows.map((r) => r.language))].sort();
  const decades = [...new Set(rows.map((r) => Math.floor(r.releaseYear / 10) * 10))].sort((a, b) => b - a);
  return { genres, languages, decades };
}

export async function getTitle(slug: string) {
  await connection();
  return prisma.media.findUnique({
    where: { slug },
    include: {
      episodes: {
        orderBy: [{ seasonNumber: 'asc' }, { episodeNumber: 'asc' }],
        include: { sources: { select: { id: true, quality: true } } },
      },
      sources: { orderBy: [{ priority: 'asc' }, { quality: 'asc' }, { id: 'asc' }] },
    },
  });
}

export type TitleDetail = NonNullable<Awaited<ReturnType<typeof getTitle>>>;

export async function getSimilar(id: number, genres: string[]) {
  if (genres.length === 0) return [];
  return cards({
    where: { id: { not: id }, genres: { hasSome: genres } },
    orderBy: { rating: 'desc' },
    take: 12,
  });
}

export async function getByIds(ids: number[]) {
  if (ids.length === 0) return [];
  const items = await cards({ where: { id: { in: ids } } });
  // Keep the order the list was saved in.
  return ids.map((id) => items.find((m) => m.id === id)).filter((m): m is CardMedia => Boolean(m));
}

/** The newest official trailer of each title, newest first (from KinoCheck). */
export async function getLatestTrailers(take = 16) {
  await connection();
  const rows = await prisma.media.findMany({
    where: { videosAt: { not: null } },
    orderBy: { popularity: 'desc' },
    take: 200,
    select: { slug: true, title: true, videos: true },
  });
  return rows
    .map((r) => {
      const vids = (Array.isArray(r.videos) ? r.videos : []) as unknown as TitleVideo[];
      const v = vids.filter((x) => x.category === 'Trailer' || x.category === 'Teaser').sort((a, b) => (b.published ?? '').localeCompare(a.published ?? ''))[0];
      return v ? { slug: r.slug, title: r.title, video: v } : null;
    })
    .filter((x): x is { slug: string; title: string; video: TitleVideo } => x !== null)
    .sort((a, b) => (b.video.published ?? '').localeCompare(a.video.published ?? ''))
    .slice(0, take);
}