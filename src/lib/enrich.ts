/**
 * Extras for titles from three outside services, each kept inside its free limits:
 *  - OMDb: IMDb, Rotten Tomatoes and Metacritic ratings, age rating, director, cast, awards.
 *  - KinoCheck: official trailers, teasers and featurettes (YouTube videos). No key needed.
 *  - Watchmode: free, legal places to watch (Tubi, Pluto TV, Freevee, Plex…).
 * Used by the daily sync, `npm run enrich` and the admin's "Refresh extras" button.
 */
import type { PrismaClient, Prisma } from '../generated/prisma/client';

const REGION = (process.env.WATCH_REGION ?? 'US').toUpperCase();
const DAY = 864e5;

export interface Ratings {
  imdb?: { score: number; votes: number };
  rottenTomatoes?: number; // percent
  metacritic?: number; // 0–100
}

export interface TitleVideo {
  youtubeId: string;
  title: string;
  category: string;
  language: string;
  published: string | null;
  thumbnail: string;
}

export interface FreeSource {
  name: string;
  url: string;
}

type Title = { id: number; type: 'MOVIE' | 'SERIES'; tmdbId: number | null; imdbId: string | null; trailerKey: string | null };
const titleSelect = { id: true, type: true, tmdbId: true, imdbId: true, trailerKey: true } as const;

/* ---------- usage counters (stored in Setting) ---------- */

async function used(prisma: PrismaClient, key: string) {
  return Number((await prisma.setting.findUnique({ where: { key } }))?.value ?? 0);
}
async function addUse(prisma: PrismaClient, key: string, n = 1) {
  const value = String((await used(prisma, key)) + n);
  await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}
const today = () => new Date().toISOString().slice(0, 10);
const month = () => new Date().toISOString().slice(0, 7);
export const usageKeys = {
  omdb: () => `quota_omdb_${today()}`,
  kinocheck: () => `quota_kinocheck_${today()}`,
  watchmode: () => `quota_watchmode_${month()}`,
};
export const LIMITS = { omdb: 1000, kinocheck: 1000, watchmode: 2500 };

async function getJson<T>(url: string, init?: RequestInit): Promise<{ status: number; data: T | null }> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, cache: 'no-store' });
    const data = res.ok ? ((await res.json()) as T) : null;
    return { status: res.status, data };
  } finally {
    clearTimeout(t);
  }
}

/* ---------- OMDb ---------- */

type OmdbResponse = {
  Response: 'True' | 'False';
  Error?: string;
  Rated?: string;
  Director?: string;
  Actors?: string;
  Awards?: string;
  imdbRating?: string;
  imdbVotes?: string;
  Ratings?: { Source: string; Value: string }[];
};
const na = (v?: string) => (v && v !== 'N/A' ? v : null);

/** Returns false when the key is missing, invalid or out of requests (stop the batch). */
export async function enrichOmdbOne(prisma: PrismaClient, t: Title): Promise<boolean> {
  const key = process.env.OMDB_API_KEY;
  if (!key || !t.imdbId) return Boolean(key);
  const { data } = await getJson<OmdbResponse>(`https://www.omdbapi.com/?i=${encodeURIComponent(t.imdbId)}&apikey=${key}`);
  await addUse(prisma, usageKeys.omdb());
  if (!data) return true;
  if (data.Response === 'False') {
    if (/invalid api key|limit reached|not activated/i.test(data.Error ?? '')) return false;
    await prisma.media.update({ where: { id: t.id }, data: { omdbAt: new Date() } });
    return true;
  }
  const ratings: Ratings = {};
  const score = Number(na(data.imdbRating));
  if (score) ratings.imdb = { score, votes: Number((na(data.imdbVotes) ?? '0').replace(/,/g, '')) };
  for (const r of data.Ratings ?? []) {
    if (r.Source === 'Rotten Tomatoes') ratings.rottenTomatoes = parseInt(r.Value, 10);
    if (r.Source === 'Metacritic') ratings.metacritic = parseInt(r.Value, 10);
  }
  await prisma.media.update({
    where: { id: t.id },
    data: {
      ratings: ratings as unknown as Prisma.InputJsonValue,
      rated: na(data.Rated),
      director: na(data.Director)?.slice(0, 200) ?? null,
      cast: (na(data.Actors) ?? '').split(',').map((a) => a.trim()).filter(Boolean).slice(0, 8),
      awards: na(data.Awards)?.slice(0, 300) ?? null,
      omdbAt: new Date(),
    },
  });
  return true;
}

/* ---------- KinoCheck ---------- */

type KinoVideo = {
  youtube_video_id: string;
  title: string;
  categories?: string[];
  language?: string;
  published?: string;
  youtube_thumbnail?: string;
};
type KinoResponse = { trailer?: KinoVideo | null; videos?: KinoVideo[] };

/** KinoCheck's categories, best first. "News", "Compilation" and "Original" are left out. */
const CATEGORY_ORDER = ['Trailer', 'Teaser Trailer', 'Teaser', 'Spot', 'Featurette', 'Special', 'Clip'];

export async function enrichVideosOne(prisma: PrismaClient, t: Title): Promise<boolean> {
  if (!t.tmdbId) return true;
  const path = t.type === 'MOVIE' ? 'movies' : 'shows';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (process.env.KINOCHECK_API_KEY) {
    headers['X-Api-Key'] = process.env.KINOCHECK_API_KEY;
    headers['X-Api-Host'] = 'api.kinocheck.com';
  }
  const { status, data } = await getJson<KinoResponse>(
    // No `categories` filter: KinoCheck rejects some documented names; we filter below instead.
    `https://api.kinocheck.com/${path}?tmdb_id=${t.tmdbId}&language=en`,
    { headers }
  );
  await addUse(prisma, usageKeys.kinocheck());
  if (status === 429) return false;
  const vids = (data?.videos ?? [])
    .filter((v) => v.youtube_video_id && v.categories?.some((c) => CATEGORY_ORDER.includes(c)))
    .map(
      (v): TitleVideo => ({
        youtubeId: v.youtube_video_id,
        title: v.title,
        category: (v.categories?.find((c) => CATEGORY_ORDER.includes(c)) ?? 'Video').replace('Teaser Trailer', 'Teaser'),
        language: v.language ?? 'en',
        published: v.published ?? null,
        thumbnail: v.youtube_thumbnail ?? `https://i.ytimg.com/vi/${v.youtube_video_id}/hqdefault.jpg`,
      })
    )
    .sort(
      (a, b) =>
        CATEGORY_ORDER.indexOf(a.category === 'Teaser' ? 'Teaser Trailer' : a.category) -
          CATEGORY_ORDER.indexOf(b.category === 'Teaser' ? 'Teaser Trailer' : b.category) ||
        (b.published ?? '').localeCompare(a.published ?? '')
    )
    .slice(0, 8);
  await prisma.media.update({
    where: { id: t.id },
    data: {
      videos: vids as unknown as Prisma.InputJsonValue,
      videosAt: new Date(),
      // KinoCheck's pick is an official trailer, so it replaces TMDB's when there is one.
      trailerKey: data?.trailer?.youtube_video_id ?? t.trailerKey,
    },
  });
  return true;
}

/* ---------- Watchmode ---------- */

type WatchmodeSource = { name: string; type: string; region: string; web_url: string | null };

export async function enrichFreeOne(prisma: PrismaClient, t: Title): Promise<boolean> {
  const key = process.env.WATCHMODE_API_KEY;
  if (!key || !t.tmdbId) return Boolean(key);
  if ((await used(prisma, usageKeys.watchmode())) >= LIMITS.watchmode - 50) return false;
  // Watchmode accepts TMDB ids as "movie-123" or "tv-456".
  const id = `${t.type === 'MOVIE' ? 'movie' : 'tv'}-${t.tmdbId}`;
  const { status, data } = await getJson<WatchmodeSource[]>(
    `https://api.watchmode.com/v1/title/${id}/sources/?apiKey=${key}&regions=${REGION}`
  );
  await addUse(prisma, usageKeys.watchmode());
  if (status === 401 || status === 403 || status === 429) return false;
  const seen = new Set<string>();
  const free: FreeSource[] = (data ?? [])
    .filter((s) => s.type === 'free' && s.web_url && s.region === REGION)
    .filter((s) => (seen.has(s.name) ? false : (seen.add(s.name), true)))
    .map((s) => ({ name: s.name, url: s.web_url! }))
    .slice(0, 4);
  await prisma.media.update({
    where: { id: t.id },
    data: { freeSources: free as unknown as Prisma.InputJsonValue, freeAt: new Date() },
  });
  return true;
}

/* ---------- batches ---------- */

async function batch(
  prisma: PrismaClient,
  where: Prisma.MediaWhereInput,
  take: number,
  fn: (t: Title) => Promise<boolean>,
  concurrency: number
) {
  const titles = (await prisma.media.findMany({ where, orderBy: { popularity: 'desc' }, take, select: titleSelect })) as Title[];
  let done = 0;
  let stop = false;
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, titles.length) }, async () => {
      while (!stop && i < titles.length) {
        const t = titles[i++];
        try {
          if (await fn(t)) done++;
          else stop = true;
        } catch {
          /* one bad title shouldn't stop the batch */
        }
      }
    })
  );
  return done;
}

const stale = (field: 'omdbAt' | 'videosAt' | 'freeAt', days: number): Prisma.MediaWhereInput => ({
  OR: [{ [field]: null }, { [field]: { lt: new Date(Date.now() - days * DAY) } }],
});

export interface EnrichResult {
  ratings: number;
  videos: number;
  free: number;
  skipped: string[];
}

/** Refreshes the most popular titles whose extras are missing or out of date. */
export async function enrichCatalog(prisma: PrismaClient, log: (m: string) => void = () => {}): Promise<EnrichResult> {
  const skipped: string[] = [];
  let ratings = 0;
  let videos = 0;
  let free = 0;

  if (process.env.OMDB_API_KEY) {
    const room = Math.max(0, Math.min(300, LIMITS.omdb - 50 - (await used(prisma, usageKeys.omdb()))));
    ratings = await batch(prisma, { imdbId: { not: null }, ...stale('omdbAt', 7) }, room, (t) => enrichOmdbOne(prisma, t), 6);
    log(`Ratings: ${ratings} titles`);
  } else skipped.push('OMDb (no OMDB_API_KEY)');

  const kinoRoom = Math.max(0, Math.min(250, LIMITS.kinocheck - 50 - (await used(prisma, usageKeys.kinocheck()))));
  videos = await batch(prisma, { tmdbId: { not: null }, ...stale('videosAt', 3) }, kinoRoom, (t) => enrichVideosOne(prisma, t), 6);
  log(`Trailers: ${videos} titles`);

  if (process.env.WATCHMODE_API_KEY) {
    // About 2,500 a month: ~70 a day keeps a margin.
    free = await batch(prisma, { tmdbId: { not: null }, ...stale('freeAt', 14) }, 70, (t) => enrichFreeOne(prisma, t), 4);
    log(`Free sources: ${free} titles`);
  } else skipped.push('Watchmode (no WATCHMODE_API_KEY)');

  return { ratings, videos, free, skipped };
}

/** Refreshes one title right away (admin button). */
export async function enrichTitle(prisma: PrismaClient, mediaId: number) {
  const t = (await prisma.media.findUnique({ where: { id: mediaId }, select: titleSelect })) as Title | null;
  if (!t) return null;
  const [o, v, f] = await Promise.all([enrichOmdbOne(prisma, t), enrichVideosOne(prisma, t), enrichFreeOne(prisma, t)]);
  return { omdb: o, videos: v, free: f };
}
