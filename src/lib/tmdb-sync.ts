/**
 * Keeps the catalogue current from TMDB: trending, in cinemas, upcoming, on the air.
 * Stores details, trailers, air dates and where each title can be watched legally.
 * It never adds streams: only titles you have rights to get a Play button (via /admin).
 *
 * Used by `npm run sync` and by the daily /api/cron/sync route.
 */
import { Prisma, type PrismaClient } from '../generated/prisma/client';
import { enrichCatalog, type EnrichResult } from './enrich';

const BASE = process.env.TMDB_BASE_URL ?? 'https://api.themoviedb.org/3';
const IMG = process.env.TMDB_IMAGE_BASE ?? 'https://image.tmdb.org/t/p';
const REGION = (process.env.WATCH_REGION ?? 'US').toUpperCase();

// Reelhaven is for movies, scripted series and animation: no talk, news, reality or soap TV.
const SKIP_TV_GENRES = new Set([10767, 10763, 10764, 10766, 99]);
const SKIP_TV_GENRE_NAMES = new Set(['Talk', 'News', 'Reality', 'Soap', 'Documentary']);
/** TMDB movie genre id for documentaries. */
const DOCUMENTARY = 99;

// Feature content only: no short films, concert films or documentaries,
// and no series made of very short episodes.
export const MIN_MOVIE_MINUTES = 40;
export const MIN_EPISODE_MINUTES = 10;

/** Why a movie doesn't belong on Reelhaven, or null if it does. */
export function movieExclusion(runtime: number | null | undefined, genres: string[]) {
  if (runtime && runtime < MIN_MOVIE_MINUTES) return `a short film (${runtime} min)`;
  if (genres.includes('Documentary')) return 'a documentary';
  if (genres.length > 0 && genres.every((g) => g === 'Music')) return 'a concert or music film';
  return null;
}

/** Why a series doesn't belong on Reelhaven, or null if it does. */
export function seriesExclusion(episodeRuntime: number | null | undefined, genres: string[]) {
  if (genres.includes('Documentary')) return 'a documentary series';
  if (episodeRuntime && episodeRuntime < MIN_EPISODE_MINUTES) return `a series of very short episodes (${episodeRuntime} min)`;
  return null;
}
// TMDB tv "type": keep only drama-style shows (anime and cartoons are "Scripted").
const ALLOWED_TV_TYPES = new Set(['Scripted', 'Miniseries', 'Animation']);

type Provider = { provider_id: number; provider_name: string; logo_path: string | null };
type ProviderRegion = { link?: string; flatrate?: Provider[]; free?: Provider[]; ads?: Provider[]; rent?: Provider[]; buy?: Provider[] };
type Video = { site: string; type: string; key: string; official?: boolean };
type EpisodeRef = { season_number: number; episode_number: number; air_date: string | null; name: string; runtime?: number | null };

type ListItem = { id: number; adult?: boolean; genre_ids?: number[] };
type MovieDetails = {
  id: number; title: string; tagline?: string; overview?: string; release_date?: string; runtime?: number | null;
  vote_average?: number; vote_count?: number; popularity?: number; poster_path?: string | null; backdrop_path?: string | null;
  status?: string; genres?: { name: string }[]; spoken_languages?: { english_name: string }[]; original_language?: string;
  production_countries?: { name: string }[]; imdb_id?: string | null; external_ids?: { imdb_id?: string | null };
  videos?: { results: Video[] }; 'watch/providers'?: { results: Record<string, ProviderRegion> };
};
type TvDetails = Omit<MovieDetails, 'title' | 'release_date' | 'runtime'> & {
  name: string; first_air_date?: string; episode_run_time?: number[]; origin_country?: string[];
  type?: string;
  last_episode_to_air?: EpisodeRef | null; next_episode_to_air?: EpisodeRef | null; in_production?: boolean;
  seasons?: { season_number: number; name: string; episode_count: number; air_date: string | null; poster_path: string | null }[];
};
type Season = { episodes?: { episode_number: number; name: string; overview?: string; runtime?: number | null; still_path?: string | null; air_date?: string | null }[] };

export interface StoredProvider { id: number; name: string; logo: string | null }
export interface StoredProviders { flatrate: StoredProvider[]; free: StoredProvider[]; rent: StoredProvider[]; buy: StoredProvider[] }

function key() {
  const k = process.env.TMDB_API_KEY;
  if (!k) throw new Error('TMDB_API_KEY is empty in .env.');
  return k;
}

async function tmdb<T>(path: string, params: Record<string, string> = {}, attempt = 0): Promise<T> {
  const k = key();
  const url = new URL(`${BASE}${path}`);
  Object.entries(params).forEach(([p, v]) => url.searchParams.set(p, v));
  const bearer = k.length > 60;
  if (!bearer) url.searchParams.set('api_key', k);
  const res = await fetch(url, { headers: bearer ? { Authorization: `Bearer ${k}` } : {}, cache: 'no-store' });
  if (res.status === 429 && attempt < 4) {
    await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    return tmdb<T>(path, params, attempt + 1);
  }
  if (res.status === 401) throw new Error('TMDB rejected the key. Check TMDB_API_KEY in .env.');
  if (!res.ok) throw new Error(`TMDB ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

async function pool<T>(items: T[], size: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (i < items.length) await fn(items[i++]);
    })
  );
}

const img = (path: string | null | undefined, size: string) => (path ? `${IMG}/${size}${path}` : null);
const date = (s?: string | null) => (s ? new Date(`${s}T00:00:00Z`) : null);

function slugBase(title: string, year: number) {
  const s = title.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return `${s || 'title'}-${year}`;
}

function trailerOf(videos?: { results: Video[] }) {
  const yt = videos?.results.filter((v) => v.site === 'YouTube') ?? [];
  return (yt.find((v) => v.type === 'Trailer' && v.official) ?? yt.find((v) => v.type === 'Trailer') ?? yt.find((v) => v.type === 'Teaser'))?.key ?? null;
}

function providersOf(wp?: { results: Record<string, ProviderRegion> }) {
  const r = wp?.results?.[REGION];
  if (!r) return { providers: null, link: null };
  const map = (list?: Provider[]) => (list ?? []).map((p) => ({ id: p.provider_id, name: p.provider_name, logo: img(p.logo_path, 'w92') }));
  const providers: StoredProviders = {
    flatrate: map(r.flatrate),
    free: [...map(r.free), ...map(r.ads)],
    rent: map(r.rent),
    buy: map(r.buy),
  };
  return { providers: providers as unknown as Prisma.InputJsonValue, link: r.link ?? null };
}

async function listIds(paths: string[], pages: number, isTv: boolean) {
  const ids = new Set<number>();
  for (const path of paths) {
    for (let page = 1; page <= pages; page++) {
      const { results } = await tmdb<{ results: ListItem[] }>(path, { page: String(page), region: REGION });
      results
        .filter((r) => !r.adult && !(isTv ? r.genre_ids?.some((g) => SKIP_TV_GENRES.has(g)) : r.genre_ids?.includes(DOCUMENTARY)))
        .forEach((r) => ids.add(r.id));
    }
  }
  return ids;
}

async function uniqueSlug(prisma: PrismaClient, base: string, tmdbId: number) {
  const taken = await prisma.media.findUnique({ where: { slug: base }, select: { id: true } });
  return taken ? `${base}-${tmdbId}` : base;
}

export interface SeasonInfo { number: number; name: string; episodeCount: number; airDate: string | null; posterUrl: string | null }

/** Every season with at least one episode; Specials (season 0) go last. */
function seasonsOf(d: TvDetails): SeasonInfo[] {
  const list = (d.seasons ?? [])
    .filter((s) => s.episode_count > 0)
    .map((s) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count, airDate: s.air_date, posterUrl: img(s.poster_path, 'w342') }));
  return [...list.filter((s) => s.number > 0), ...list.filter((s) => s.number === 0)];
}

/** Fetches one season from TMDB and saves its episodes. Returns how many were saved. */
export async function loadSeason(prisma: PrismaClient, mediaId: number, tmdbId: number, seasonNumber: number) {
  const season = await tmdb<Season>(`/tv/${tmdbId}/season/${seasonNumber}`);
  const eps = season.episodes ?? [];
  // One bulk insert-or-update per season: a single round trip, even for 100+ episode
  // anime seasons on a database far away. Existing rows keep their id, so streams stay attached.
  for (let i = 0; i < eps.length; i += 500) {
    const rows = eps.slice(i, i + 500).map(
      (ep) => Prisma.sql`(${mediaId}, ${seasonNumber}, ${ep.episode_number}, ${ep.name || `Episode ${ep.episode_number}`},
        ${ep.overview || null}, ${ep.runtime ?? null}, ${img(ep.still_path, 'w500')}, ${date(ep.air_date)})`
    );
    await prisma.$executeRaw`
      INSERT INTO "Episode" ("mediaId", "seasonNumber", "episodeNumber", "title", "overview", "runtime", "stillUrl", "airDate")
      VALUES ${Prisma.join(rows)}
      ON CONFLICT ("mediaId", "seasonNumber", "episodeNumber") DO UPDATE SET
        "title" = EXCLUDED."title",
        "overview" = EXCLUDED."overview",
        "runtime" = COALESCE(EXCLUDED."runtime", "Episode"."runtime"),
        "stillUrl" = EXCLUDED."stillUrl",
        "airDate" = EXCLUDED."airDate"`;
  }  return eps.length;
}

export interface SyncResult { movies: number; series: number; episodes: number; removed: number; failed: string[]; seconds: number; extras?: EnrichResult }

/** Titles an admin locked, and the hand-written open films, keep their text and artwork. */
type Existing = { id: number; credit: string | null; locked: boolean } | null;
const protectedTitle = (e: Existing) => Boolean(e && (e.credit || e.locked));

/** Deletes titles (with their episodes, servers and saved YouTube searches). */
async function removeTitles(prisma: PrismaClient, where: Prisma.MediaWhereInput) {
  const ids = (await prisma.media.findMany({ where, select: { id: true } })).map((m) => m.id);
  if (ids.length === 0) return 0;
  await prisma.youTubeSearch.deleteMany({ where: { mediaId: { in: ids } } });
  return (await prisma.media.deleteMany({ where: { id: { in: ids } } })).count;
}

/** Removes anything already stored that breaks the feature-only rules. */
export async function cleanupCatalog(prisma: PrismaClient) {
  // Series without a stored runtime are judged by the average length of their episodes.
  const shortSeries = await prisma.$queryRaw<{ id: number }[]>`
    SELECT m.id FROM "Media" m
    WHERE m.type = 'SERIES' AND (
      m.runtime < ${MIN_EPISODE_MINUTES}
      OR (m.runtime IS NULL AND (SELECT avg(e.runtime) FROM "Episode" e WHERE e."mediaId" = m.id AND e.runtime > 0) < ${MIN_EPISODE_MINUTES})
    )`;
  return removeTitles(prisma, {
    OR: [
      { type: 'MOVIE', runtime: { lt: MIN_MOVIE_MINUTES } },
      { genres: { has: 'Documentary' } },
      { type: 'MOVIE', genres: { equals: ['Music'] } },
      { id: { in: shortSeries.map((s) => s.id) } },
    ],
  });
}

export type TitleResult = { mediaId: number; episodes?: number } | { removed: number; reason: string };

/** Creates or refreshes one movie from TMDB. */
export async function upsertMovie(prisma: PrismaClient, id: number, opts: { trending?: boolean } = {}): Promise<TitleResult> {
  const d = await tmdb<MovieDetails>(`/movie/${id}`, { append_to_response: 'videos,watch/providers' });
  const why = movieExclusion(d.runtime, (d.genres ?? []).map((g) => g.name));
  if (why) {
    const gone = await removeTitles(prisma, { type: 'MOVIE', tmdbId: id });
    return { removed: gone, reason: `${d.title} is ${why}. Reelhaven lists feature films only.` };
  }
  const released = date(d.release_date);
  const year = released?.getUTCFullYear() ?? new Date().getUTCFullYear();
  const { providers, link } = providersOf(d['watch/providers']);
  const rating = d.vote_count && d.vote_count >= 20 ? Number((d.vote_average ?? 0).toFixed(1)) : 0;
  const data = {
    title: d.title,
    tagline: d.tagline || null,
    overview: d.overview || null,
    releaseYear: year,
    releaseDate: released,
    runtime: d.runtime || null,
    rating,
    popularity: d.popularity ?? 0,
    posterUrl: img(d.poster_path, 'w500'),
    backdropUrl: img(d.backdrop_path, 'w1280'),
    trailerKey: trailerOf(d.videos),
    language: d.spoken_languages?.[0]?.english_name || d.original_language || 'English',
    country: d.production_countries?.[0]?.name ?? 'United States',
    genres: (d.genres ?? []).map((g) => g.name),
    status: d.status ?? null,
    imdbId: d.imdb_id || null,
    providers: providers ?? undefined,
    providersLink: link,
    isTrending: Boolean(opts.trending),
    syncedAt: new Date(),
  };
  const existing: Existing = await prisma.media.findUnique({
    where: { type_tmdbId: { type: 'MOVIE', tmdbId: id } },
    select: { id: true, credit: true, locked: true },
  });
  if (existing && protectedTitle(existing)) {
    await prisma.media.update({
      where: { id: existing.id },
      data: {
        popularity: data.popularity,
        rating,
        syncedAt: data.syncedAt,
        // Open films (credit) take TMDB artwork; locked titles keep the admin's.
        ...(existing.credit && !existing.locked && { posterUrl: data.posterUrl ?? undefined, backdropUrl: data.backdropUrl ?? undefined }),
      },
    });
    return { mediaId: existing.id };
  }
  if (existing) {
    await prisma.media.update({ where: { id: existing.id }, data });
    return { mediaId: existing.id };
  }
  const created = await prisma.media.create({
    data: { ...data, type: 'MOVIE', tmdbId: id, slug: await uniqueSlug(prisma, slugBase(d.title, year), id) },
  });
  return { mediaId: created.id };
}

export type SeriesResult = TitleResult;

/** Creates or refreshes one series from TMDB, with the episodes of its current seasons. */
export async function upsertSeries(prisma: PrismaClient, id: number, opts: { trending?: boolean } = {}): Promise<SeriesResult> {
  const d = await tmdb<TvDetails>(`/tv/${id}`, { append_to_response: 'videos,watch/providers,external_ids' });
  const fits = (!d.type || ALLOWED_TV_TYPES.has(d.type)) && !(d.genres ?? []).some((g) => SKIP_TV_GENRE_NAMES.has(g.name));
  if (!fits) {
    const removed = await prisma.media.deleteMany({ where: { type: 'SERIES', tmdbId: id, credit: null, locked: false } });
    return { removed: removed.count, reason: `${d.name} is ${d.type ?? 'a TV show'}, not a movie, series or animation.` };
  }
  const why = seriesExclusion(d.episode_run_time?.[0] ?? d.last_episode_to_air?.runtime, (d.genres ?? []).map((g) => g.name));
  if (why) {
    const gone = await removeTitles(prisma, { type: 'SERIES', tmdbId: id });
    return { removed: gone, reason: `${d.name} is ${why}. Reelhaven lists full-length series only.` };
  }
  const first = date(d.first_air_date);
  const year = first?.getUTCFullYear() ?? new Date().getUTCFullYear();
  const { providers, link } = providersOf(d['watch/providers']);
  const rating = d.vote_count && d.vote_count >= 20 ? Number((d.vote_average ?? 0).toFixed(1)) : 0;
  // Schedule data always refreshes, even for locked titles.
  const live = {
    popularity: d.popularity ?? 0,
    rating,
    status: d.status ?? null,
    isComplete: d.status === 'Ended' || d.status === 'Canceled',
    nextAirDate: date(d.next_episode_to_air?.air_date),
    seasons: seasonsOf(d) as unknown as Prisma.InputJsonValue,
    imdbId: d.external_ids?.imdb_id || null,
    syncedAt: new Date(),
  };
  const data = {
    ...live,
    title: d.name,
    tagline: d.tagline || null,
    overview: d.overview || null,
    releaseYear: year,
    releaseDate: first,
    runtime: d.episode_run_time?.[0] ?? null,
    posterUrl: img(d.poster_path, 'w500'),
    backdropUrl: img(d.backdrop_path, 'w1280'),
    trailerKey: trailerOf(d.videos),
    language: d.spoken_languages?.[0]?.english_name || d.original_language || 'English',
    country: d.production_countries?.[0]?.name ?? d.origin_country?.[0] ?? 'United States',
    genres: (d.genres ?? []).map((g) => g.name),
    providers: providers ?? undefined,
    providersLink: link,
    isTrending: Boolean(opts.trending),
  };

  const existing: Existing = await prisma.media.findUnique({
    where: { type_tmdbId: { type: 'SERIES', tmdbId: id } },
    select: { id: true, credit: true, locked: true },
  });
  const media = existing
    ? await prisma.media.update({ where: { id: existing.id }, data: protectedTitle(existing) ? live : data })
    : await prisma.media.create({ data: { ...data, type: 'SERIES', tmdbId: id, slug: await uniqueSlug(prisma, slugBase(d.name, year), id) } });

  // Episodes of the latest aired season and the upcoming one: enough for Latest, Schedule and the episode list.
  const seasons = new Set<number>();
  if (d.last_episode_to_air?.season_number) seasons.add(d.last_episode_to_air.season_number);
  if (d.next_episode_to_air?.season_number) seasons.add(d.next_episode_to_air.season_number);
  let episodes = 0;
  for (const s of seasons) episodes += await loadSeason(prisma, media.id, id, s);

  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const fresh = await prisma.episode.count({ where: { mediaId: media.id, airDate: { gte: weekAgo, lte: new Date() } } });
  await prisma.media.update({ where: { id: media.id }, data: { newEpisodes: fresh } });
  return { mediaId: media.id, episodes };
}

export async function syncCatalog(prisma: PrismaClient, log: (msg: string) => void = () => {}): Promise<SyncResult> {
  const started = Date.now();
  const failed: string[] = [];
  let episodes = 0;
  let removedShows = 0;
  let removedMovies = 0;

  const cleaned = await cleanupCatalog(prisma);
  if (cleaned) log(`Removed ${cleaned} short films, documentaries or short-episode series.`);

  log(`Fetching lists for region ${REGION}…`);
  const trendingMovies = await listIds(['/trending/movie/week'], 2, false);
  const trendingTv = await listIds(['/trending/tv/week'], 2, true);
  const movieIds = new Set([...trendingMovies, ...(await listIds(['/movie/now_playing', '/movie/popular', '/movie/upcoming'], 2, false))]);
  const tvIds = new Set([...trendingTv, ...(await listIds(['/tv/on_the_air', '/tv/popular', '/tv/airing_today'], 2, true))]);

  // Anime and cartoons: popular animated series and films.
  log('Fetching anime and cartoons…');
  (await listIds(['/discover/tv?with_genres=16&with_original_language=ja&sort_by=popularity.desc', '/discover/tv?with_genres=16&without_original_language=ja&sort_by=popularity.desc'], 2, true)).forEach((id) => tvIds.add(id));
  (await listIds(['/discover/movie?with_genres=16&sort_by=popularity.desc'], 2, false)).forEach((id) => movieIds.add(id));

  // Re-check every series already in the catalogue: followed shows stay current, and shows that no longer fit are removed.
  const known = await prisma.media.findMany({ where: { type: 'SERIES', tmdbId: { not: null }, credit: null }, select: { tmdbId: true } });
  known.forEach((r) => r.tmdbId && tvIds.add(r.tmdbId));

  // Trending is recalculated each run; hand-picked and locked titles keep their flag.
  await prisma.media.updateMany({ where: { credit: null, locked: false }, data: { isTrending: false } });

  log(`Syncing ${movieIds.size} movies…`);
  await pool([...movieIds], 8, async (id) => {
    try {
      const r = await upsertMovie(prisma, id, { trending: trendingMovies.has(id) });
      if ('removed' in r) removedMovies += r.removed;
    } catch (e) {
      failed.push(`movie ${id}: ${(e as Error).message}`);
    }
  });

  log(`Syncing ${tvIds.size} series…`);
  await pool([...tvIds], 6, async (id) => {
    try {
      const r = await upsertSeries(prisma, id, { trending: trendingTv.has(id) });
      if ('removed' in r) removedShows += r.removed;
      else episodes += r.episodes ?? 0;
    } catch (e) {
      failed.push(`tv ${id}: ${(e as Error).message}`);
    }
  });

  return { movies: movieIds.size - removedMovies, series: tvIds.size - removedShows, episodes, removed: removedShows + removedMovies + cleaned, failed, seconds: Math.round((Date.now() - started) / 1000) };
}

/** Runs the sync and records it in the dashboard's history. */
export async function runSync(prisma: PrismaClient, trigger: 'admin' | 'cron' | 'cli', log?: (msg: string) => void) {
  const run = await prisma.syncRun.create({ data: { trigger } });
  try {
    const r = await syncCatalog(prisma, log);
    // Ratings, official trailers and free sources for the most popular titles.
    const extras = await enrichCatalog(prisma, log).catch((e) => {
      log?.(`Extras skipped: ${(e as Error).message}`);
      return null;
    });
    if (extras) r.extras = extras;
    await prisma.syncRun.update({
      where: { id: run.id },
      data: {
        finishedAt: new Date(),
        ok: r.failed.length === 0,
        movies: r.movies,
        series: r.series,
        episodes: r.episodes,
        removed: r.removed,
        failed: r.failed.length,
        message: r.failed.slice(0, 20).join('\n') || null,
      },
    });
    return r;
  } catch (e) {
    await prisma.syncRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), ok: false, message: (e as Error).message } });
    throw e;
  }
}

export interface TmdbSearchResult {
  tmdbId: number;
  type: 'MOVIE' | 'SERIES';
  title: string;
  year: number | null;
  posterUrl: string | null;
  overview: string;
}

/** Search TMDB for movies and series to import. */
export async function searchTmdb(query: string): Promise<TmdbSearchResult[]> {
  type Hit = { id: number; media_type: string; title?: string; name?: string; release_date?: string; first_air_date?: string; poster_path?: string | null; overview?: string; adult?: boolean };
  const { results } = await tmdb<{ results: Hit[] }>('/search/multi', { query, include_adult: 'false' });
  return results
    .filter((r) => (r.media_type === 'movie' || r.media_type === 'tv') && !r.adult)
    .slice(0, 12)
    .map((r) => ({
      tmdbId: r.id,
      type: r.media_type === 'movie' ? 'MOVIE' : 'SERIES',
      title: r.title ?? r.name ?? 'Untitled',
      year: Number((r.release_date ?? r.first_air_date ?? '').slice(0, 4)) || null,
      posterUrl: img(r.poster_path, 'w185'),
      overview: r.overview ?? '',
    }));
}