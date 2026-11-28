'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { slugify } from '@/lib/format';
import { youTubeId } from '@/lib/youtube';
import {
  MIN_PASSWORD,
  bumpEpoch,
  clearFailures,
  clientKey,
  endSession,
  isAdmin,
  lockedFor,
  logActivity,
  recordFailure,
  requireAdmin,
  setPassword,
  startSession,
  verifyPassword,
} from '@/lib/admin/auth';
import { checkMany, checkSource } from '@/lib/admin/health';
import { enrichTitle } from '@/lib/enrich';
import { DAILY_QUOTA, applyChannelLists, channelLists, markChannel, quotaUsed, searchYouTube, type Candidate } from '@/lib/admin/youtube-finder';
import { movieExclusion, runSync, searchTmdb, seriesExclusion, upsertMovie, upsertSeries, type TmdbSearchResult } from '@/lib/tmdb-sync';

export type FormState = { ok?: boolean; message?: string } | null;

const done = (message: string): FormState => ({ ok: true, message });
const fail = (message: string): FormState => ({ ok: false, message });
const refresh = () => revalidatePath('/', 'layout');

/* ========== sign in / out ========== */

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const key = await clientKey();
  const wait = lockedFor(key);
  if (wait) return fail(`Too many wrong passwords. Try again in ${wait} seconds.`);
  const pw = String(form.get('password') ?? '');
  if (!(await verifyPassword(pw))) {
    recordFailure(key);
    await logActivity('Failed sign-in', `From ${key}`);
    return fail('That password isn’t correct.');
  }
  clearFailures(key);
  await startSession(form.get('remember') === 'on');
  await logActivity('Signed in', `From ${key}`);
  redirect('/admin');
}

export async function signOut() {
  await endSession();
  redirect('/admin/login');
}

export async function signOutEverywhere() {
  await requireAdmin();
  await bumpEpoch();
  await logActivity('Signed out all sessions');
  redirect('/admin/login');
}

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const current = String(form.get('current') ?? '');
  const next = String(form.get('next') ?? '');
  const confirm = String(form.get('confirm') ?? '');
  if (!(await verifyPassword(current))) return fail('Your current password isn’t correct.');
  if (next.length < MIN_PASSWORD) return fail(`Use at least ${MIN_PASSWORD} characters.`);
  if (next !== confirm) return fail('The new passwords don’t match.');
  if (next === current) return fail('Choose a password different from the current one.');
  await setPassword(next);
  await startSession(false);
  await logActivity('Changed admin password');
  return done('Password changed. Other devices have been signed out.');
}

/* ========== titles ========== */

export async function searchTmdbAction(
  query: string
): Promise<{ results: (TmdbSearchResult & { inCatalog: number | null })[]; error?: string }> {
  if (!(await isAdmin())) return { results: [], error: 'Sign in again.' };
  if (!process.env.TMDB_API_KEY) return { results: [], error: 'Add TMDB_API_KEY to use search.' };
  const q = query.trim();
  if (q.length < 2) return { results: [] };
  try {
    const results = await searchTmdb(q);
    const known = results.length
      ? await prisma.media.findMany({
          where: { OR: results.map((r) => ({ type: r.type, tmdbId: r.tmdbId })) },
          select: { id: true, type: true, tmdbId: true },
        })
      : [];
    return {
      results: results.map((r) => ({
        ...r,
        inCatalog: known.find((k) => k.type === r.type && k.tmdbId === r.tmdbId)?.id ?? null,
      })),
    };
  } catch (e) {
    return { results: [], error: (e as Error).message };
  }
}

export async function importFromTmdb(type: 'MOVIE' | 'SERIES', tmdbId: number): Promise<{ id?: number; error?: string }> {
  if (!(await isAdmin())) return { error: 'Sign in again.' };
  try {
    if (type === 'MOVIE') {
      const res = await upsertMovie(prisma, tmdbId);
      if ('removed' in res) return { error: res.reason };
      const id = res.mediaId;
      const m = await prisma.media.findUnique({ where: { id }, select: { title: true } });
      await logActivity('Imported title from TMDB', m?.title);
      refresh();
      return { id };
    }
    const r = await upsertSeries(prisma, tmdbId);
    if ('removed' in r) return { error: r.reason };
    const m = await prisma.media.findUnique({ where: { id: r.mediaId }, select: { title: true } });
    await logActivity('Imported title from TMDB', `${m?.title} (${r.episodes} episodes)`);
    refresh();
    return { id: r.mediaId };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalUrl = z.preprocess(blank, z.string().trim().url('Use a full https:// link.').optional());
const optionalText = (max: number) => z.preprocess(blank, z.string().trim().max(max).optional());

const TitleFields = z.object({
  title: z.string().trim().min(1, 'Add a title.').max(200),
  type: z.enum(['MOVIE', 'SERIES']),
  releaseYear: z.coerce.number().int().min(1880, 'Check the year.').max(2100, 'Check the year.'),
  runtime: z.preprocess(blank, z.coerce.number().int().min(0).max(1000).optional()),
  tagline: optionalText(200),
  overview: optionalText(5000),
  genres: z.string().trim().max(300).default(''),
  language: z.string().trim().min(1, 'Add a language.').max(60),
  country: z.string().trim().min(1, 'Add a country.').max(60),
  posterUrl: optionalUrl,
  backdropUrl: optionalUrl,
  trailerKey: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() ? youTubeId(v.trim()) ?? v.trim() : undefined),
    z.string().max(20, 'Paste a YouTube link or video id.').optional()
  ),
  credit: optionalText(300),
  status: optionalText(40),
});

function titleData(d: z.infer<typeof TitleFields>) {
  return {
    title: d.title,
    releaseYear: d.releaseYear,
    runtime: d.runtime ?? null,
    tagline: d.tagline ?? null,
    overview: d.overview ?? null,
    genres: d.genres.split(',').map((g) => g.trim()).filter(Boolean),
    language: d.language,
    country: d.country,
    posterUrl: d.posterUrl ?? null,
    backdropUrl: d.backdropUrl ?? null,
    trailerKey: d.trailerKey ?? null,
    credit: d.credit ?? null,
    status: d.status ?? null,
  };
}

/** Same feature-only rules as the sync: no shorts, documentaries, concert films or short-episode series. */
function breaksRules(d: z.infer<typeof TitleFields>) {
  const genres = d.genres.split(',').map((g) => g.trim()).filter(Boolean);
  const why = d.type === 'MOVIE' ? movieExclusion(d.runtime, genres) : seriesExclusion(d.runtime, genres);
  return why ? `This is ${why}. Reelhaven lists feature films and full-length series only.` : null;
}

export async function createTitle(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = TitleFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error.issues.map((i) => i.message).join(' '));
  const d = parsed.data;
  const rule = breaksRules(d);
  if (rule) return fail(rule);
  let slug = slugify(d.title, d.releaseYear);
  if (await prisma.media.findUnique({ where: { slug } })) slug = `${slug}-${Date.now().toString(36)}`;
  const media = await prisma.media.create({ data: { ...titleData(d), type: d.type, slug, locked: true } });
  await logActivity('Created title', d.title);
  refresh();
  redirect(`/admin/titles/${media.id}?created=1`);
}

export async function updateTitle(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(form.get('id'));
  const parsed = TitleFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error.issues.map((i) => i.message).join(' '));
  const rule = breaksRules(parsed.data);
  if (rule) return fail(rule);
  const media = await prisma.media.findUnique({ where: { id }, select: { id: true } });
  if (!media) return fail('That title no longer exists.');
  await prisma.media.update({
    where: { id },
    data: {
      ...titleData(parsed.data),
      locked: form.get('locked') === 'on',
      isFeatured: form.get('isFeatured') === 'on',
      isTrending: form.get('isTrending') === 'on',
    },
  });
  await logActivity('Edited title', parsed.data.title);
  refresh();
  return done('Saved.');
}

export async function refreshFromTmdb(id: number): Promise<FormState> {
  await requireAdmin();
  const m = await prisma.media.findUnique({ where: { id }, select: { tmdbId: true, type: true, title: true, locked: true } });
  if (!m?.tmdbId) return fail('This title isn’t linked to TMDB.');
  try {
    // A manual refresh is meant to overwrite text and artwork, so unlock first.
    if (m.locked) await prisma.media.update({ where: { id }, data: { locked: false } });
    const r = m.type === 'MOVIE' ? await upsertMovie(prisma, m.tmdbId) : await upsertSeries(prisma, m.tmdbId);
    if ('removed' in r) {
      await logActivity('Removed title', r.reason);
      refresh();
      redirect('/admin/titles?deleted=1');
    }
    await logActivity('Refreshed from TMDB', m.title);
    refresh();
    return done('Updated from TMDB.');
  } catch (e) {
    return fail((e as Error).message);
  }
}

export async function setFlag(id: number, flag: 'isFeatured' | 'isTrending' | 'locked', value: boolean) {
  await requireAdmin();
  const m = await prisma.media.update({ where: { id }, data: { [flag]: value }, select: { title: true } });
  const label = {
    isFeatured: value ? 'Pinned to banner' : 'Unpinned from banner',
    isTrending: value ? 'Marked trending' : 'Unmarked trending',
    locked: value ? 'Locked edits' : 'Unlocked edits',
  }[flag];
  await logActivity(label, m.title);
  refresh();
}

export async function deleteTitle(id: number) {
  await requireAdmin();
  const m = await prisma.media.delete({ where: { id }, select: { title: true } }).catch(() => null);
  if (m) await logActivity('Deleted title', m.title);
  refresh();
  redirect('/admin/titles?deleted=1');
}

export type BulkAction = 'feature' | 'unfeature' | 'trend' | 'untrend' | 'lock' | 'unlock' | 'delete';

export async function bulkTitles(ids: number[], action: BulkAction) {
  await requireAdmin();
  if (ids.length === 0) return;
  const where = { id: { in: ids.slice(0, 500) } };
  if (action === 'delete') await prisma.media.deleteMany({ where });
  else {
    const data = {
      feature: { isFeatured: true },
      unfeature: { isFeatured: false },
      trend: { isTrending: true },
      untrend: { isTrending: false },
      lock: { locked: true },
      unlock: { locked: false },
    }[action];
    await prisma.media.updateMany({ where, data });
  }
  await logActivity(`Bulk ${action}`, `${ids.length} titles`);
  refresh();
}

/* ========== streams ========== */

const fileUrl = z
  .string()
  .trim()
  .url('Use a full https:// link.')
  .refine((u) => u.startsWith('https://') || u.startsWith('http://localhost'), 'Use an https:// link.')
  .refine((u) => /\.(m3u8|mp4|webm)$/i.test(new URL(u).pathname), 'Use a direct .m3u8, .mp4 or .webm file.');

const StreamFields = z.object({
  mediaId: z.coerce.number().int(),
  server: z.string().trim().min(1, 'Name the server, e.g. Main or Backup.').max(40),
  priority: z.coerce.number().int().min(0).max(99).default(0),
  quality: z.enum(['UHD_4K', 'FHD_1080P', 'HD_720P', 'SD_480P']),
  streamUrl: z
    .string()
    .trim()
    .refine(
      (u) => youTubeId(u) !== null || fileUrl.safeParse(u).success,
      'Use a direct https:// .m3u8, .mp4 or .webm file, or an official YouTube link. Web pages and other sites’ players are not accepted.'
    ),
  subtitlesUrl: optionalUrl,
  license: z.string().trim().min(1, 'Add the licence for this copy.').max(80),
  episodeId: z.preprocess(blank, z.coerce.number().int().optional()),
  rights: z.literal('on', { error: 'Confirm you have the right to stream this.' }),
});

export async function addStream(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = StreamFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error.issues.map((i) => i.message).join(' '));
  const d = parsed.data;
  const media = await prisma.media.findUnique({ where: { id: d.mediaId }, select: { id: true, type: true, title: true } });
  if (!media) return fail('That title no longer exists.');
  if (media.type === 'SERIES' && !d.episodeId) return fail('Pick the episode this stream is for.');

  const yt = youTubeId(d.streamUrl);
  const created = await prisma.mediaSource.create({
    data: {
      mediaId: media.id,
      episodeId: media.type === 'SERIES' ? d.episodeId! : null,
      provider: yt ? 'youtube' : 'file',
      server: d.server,
      priority: d.priority,
      quality: d.quality,
      streamUrl: yt ? `https://www.youtube.com/watch?v=${yt}` : d.streamUrl,
      subtitlesUrl: yt ? null : d.subtitlesUrl ?? null,
      license: d.license,
    },
  });
  const h = await checkSource(created.id);
  await logActivity('Added server', `${media.title}: ${d.server}`);
  refresh();
  return h?.ok
    ? done(`Added ${d.server}. It responded correctly.`)
    : fail(`Added ${d.server}, but the health check failed (${h?.error}). Check the link.`);
}

export async function updateStream(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(form.get('id'));
  const server = String(form.get('server') ?? '').trim();
  const priority = Number(form.get('priority'));
  const license = String(form.get('license') ?? '').trim();
  if (!server || server.length > 40) return fail('Give the server a name up to 40 characters.');
  if (!Number.isInteger(priority) || priority < 0 || priority > 99) return fail('Order is a number from 0 to 99.');
  await prisma.mediaSource.update({ where: { id }, data: { server, priority, ...(license && { license }) } });
  await logActivity('Edited server', server);
  refresh();
  return done('Saved.');
}

export async function deleteStream(id: number) {
  await requireAdmin();
  const s = await prisma.mediaSource
    .delete({ where: { id }, include: { media: { select: { title: true } } } })
    .catch(() => null);
  if (s) await logActivity('Removed server', `${s.media.title}: ${s.server}`);
  refresh();
}

export async function moveStream(id: number, dir: -1 | 1) {
  await requireAdmin();
  const s = await prisma.mediaSource.findUnique({ where: { id } });
  if (!s) return;
  await prisma.mediaSource.update({ where: { id }, data: { priority: Math.max(0, Math.min(99, s.priority + dir)) } });
  refresh();
}

export async function checkStreamAction(id: number) {
  await requireAdmin();
  const h = await checkSource(id);
  refresh();
  return h;
}

/** Saves the result of a check the admin's browser ran (how viewers actually load the file). */
export async function saveCheck(results: { id: number; ok: boolean; error?: string }[]) {
  await requireAdmin();
  const now = new Date();
  await prisma.$transaction(
    results.slice(0, 500).map((r) =>
      prisma.mediaSource.update({
        where: { id: r.id },
        data: { lastStatus: r.ok ? 'ok' : 'error', lastError: r.ok ? null : (r.error ?? 'Did not load').slice(0, 300), lastCheckedAt: now },
      })
    )
  );
  const bad = results.filter((r) => !r.ok).length;
  if (results.length > 1) await logActivity('Checked servers', `${results.length - bad} working, ${bad} failing`);
  refresh();
}

/** id, kind and link of servers to check in the browser. */
export async function listForCheck(onlyMediaId?: number) {
  await requireAdmin();
  return prisma.mediaSource.findMany({
    where: onlyMediaId ? { mediaId: onlyMediaId } : {},
    select: { id: true, provider: true, streamUrl: true },
  });
}

export async function checkAllStreams(onlyMediaId?: number) {
  await requireAdmin();
  const ids = (
    await prisma.mediaSource.findMany({ where: onlyMediaId ? { mediaId: onlyMediaId } : {}, select: { id: true } })
  ).map((s) => s.id);
  const r = await checkMany(ids);
  await logActivity('Checked servers', `${r.ok} working, ${r.bad} failing`);
  refresh();
  return r;
}

/* ========== sync ========== */

export async function runSyncNow(): Promise<FormState> {
  await requireAdmin();
  if (!process.env.TMDB_API_KEY) return fail('Add TMDB_API_KEY first.');
  const running = await prisma.syncRun.findFirst({
    where: { finishedAt: null, startedAt: { gte: new Date(Date.now() - 10 * 60e3) } },
  });
  if (running) return fail('A sync is already running. Wait for it to finish.');
  try {
    const r = await runSync(prisma, 'admin');
    await logActivity('Ran catalogue sync', `${r.movies} movies, ${r.series} series, ${r.episodes} episodes in ${r.seconds}s`);
    refresh();
    return r.failed.length
      ? fail(`Finished in ${r.seconds}s with ${r.failed.length} errors. See the history below.`)
      : done(`Done in ${r.seconds}s: ${r.movies} movies, ${r.series} series, ${r.episodes} episodes.`);
  } catch (e) {
    return fail((e as Error).message);
  }
}

/* ========== activity ========== */

export async function clearActivity() {
  await requireAdmin();
  await prisma.adminLog.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 30 * 864e5) } } });
  await logActivity('Cleared activity older than 30 days');
  revalidatePath('/admin/activity');
}

/* ========== YouTube finder ========== */

const CACHE_DAYS = 14;

export type FinderResult = {
  query?: string;
  candidates: Candidate[];
  cachedAt?: string;
  fromCache?: boolean;
  quota: { used: number; limit: number };
  error?: string;
  approvedIds: string[];
};

async function finderTarget(mediaId: number, episodeId: number | null) {
  const media = await prisma.media.findUnique({
    where: { id: mediaId },
    select: { id: true, title: true, releaseYear: true, runtime: true, type: true, sources: { select: { streamUrl: true, provider: true } } },
  });
  if (!media) return null;
  const episode = episodeId
    ? await prisma.episode.findUnique({ where: { id: episodeId }, select: { seasonNumber: true, episodeNumber: true, title: true, runtime: true } })
    : null;
  return { media, episode };
}

/** Searches YouTube for a title (or episode). Uses the cache unless `fresh` is set. */
export async function findOnYouTube(mediaId: number, episodeId: number | null, fresh = false): Promise<FinderResult> {
  await requireAdmin();
  const quota = { used: await quotaUsed(), limit: DAILY_QUOTA };
  const target = await finderTarget(mediaId, episodeId);
  if (!target) return { candidates: [], quota, error: 'That title no longer exists.', approvedIds: [] };
  const approvedIds = target.media.sources
    .filter((s) => s.provider === 'youtube')
    .map((s) => youTubeId(s.streamUrl))
    .filter((x): x is string => Boolean(x));

  const cached = await prisma.youTubeSearch.findFirst({ where: { mediaId, episodeId } });
  const fresh14 = cached && Date.now() - cached.createdAt.getTime() < CACHE_DAYS * 864e5;
  if (cached && fresh14 && !fresh) {
    const all = cached.results as unknown as Candidate[];
    return {
      query: cached.query,
      candidates: applyChannelLists(all, await channelLists()).filter((c) => !cached.dismissed.includes(c.videoId)),
      cachedAt: cached.createdAt.toISOString(),
      fromCache: true,
      quota,
      approvedIds,
    };
  }
  if (!process.env.YOUTUBE_API_KEY) return { candidates: [], quota, error: 'Add YOUTUBE_API_KEY to the environment first.', approvedIds };

  try {
    const { media, episode } = target;
    const { query, candidates } = await searchYouTube({
      title: media.title,
      year: media.releaseYear,
      runtime: episode?.runtime ?? (media.type === 'MOVIE' ? media.runtime : null),
      episode: episode ? { season: episode.seasonNumber, episode: episode.episodeNumber, title: episode.title } : undefined,
    });
    const dismissed = cached?.dismissed ?? [];
    const data = { query, results: candidates as unknown as object, createdAt: new Date() };
    if (cached) await prisma.youTubeSearch.update({ where: { id: cached.id }, data });
    else await prisma.youTubeSearch.create({ data: { ...data, mediaId, episodeId } });
    await logActivity('Searched YouTube', `${media.title}${episode ? ` S${episode.seasonNumber}E${episode.episodeNumber}` : ''}: ${candidates.length} results`);
    return {
      query,
      candidates: applyChannelLists(candidates, await channelLists()).filter((c) => !dismissed.includes(c.videoId)),
      cachedAt: new Date().toISOString(),
      quota: { used: await quotaUsed(), limit: DAILY_QUOTA },
      approvedIds,
    };
  } catch (e) {
    return { candidates: [], quota: { used: await quotaUsed(), limit: DAILY_QUOTA }, error: (e as Error).message, approvedIds };
  }
}

/** Adds an approved official upload as a YouTube server. */
export async function approveYouTube(mediaId: number, episodeId: number | null, videoId: string, channelTitle: string, channelId: string): Promise<FormState> {
  await requireAdmin();
  if (!/^[\w-]{11}$/.test(videoId)) return fail('That isn’t a YouTube video id.');
  const media = await prisma.media.findUnique({ where: { id: mediaId }, select: { title: true, type: true } });
  if (!media) return fail('That title no longer exists.');
  if (media.type === 'SERIES' && !episodeId) return fail('Pick an episode first.');
  const url = `https://www.youtube.com/watch?v=${videoId}`;
  const exists = await prisma.mediaSource.findFirst({ where: { mediaId, episodeId, streamUrl: url } });
  if (exists) return fail('This video is already a server for it.');
  const count = await prisma.mediaSource.count({ where: { mediaId, episodeId } });
  const created = await prisma.mediaSource.create({
    data: {
      mediaId,
      episodeId,
      provider: 'youtube',
      server: `YouTube: ${channelTitle}`.slice(0, 40),
      priority: count,
      quality: 'FHD_1080P',
      streamUrl: url,
      license: `Official upload by ${channelTitle}`.slice(0, 80),
    },
  });
  // Approving says this channel is official, so its uploads rank first from now on.
  if (/^[\w-]{10,40}$/.test(channelId)) await markChannel('trusted', channelId, channelTitle);
  const h = await checkSource(created.id);
  await logActivity('Approved YouTube upload', `${media.title}: ${channelTitle} (${videoId})`);
  refresh();
  return h?.ok ? done(`Added as a server. ${media.title} can now be played.`) : fail(`Added, but YouTube says: ${h?.error}.`);
}

/** Hides a result so it isn't suggested again for this title. */
export async function dismissYouTube(mediaId: number, episodeId: number | null, videoId: string) {
  await requireAdmin();
  const row = await prisma.youTubeSearch.findFirst({ where: { mediaId, episodeId } });
  if (row && !row.dismissed.includes(videoId)) {
    await prisma.youTubeSearch.update({ where: { id: row.id }, data: { dismissed: [...row.dismissed, videoId] } });
  }
}
/** Hides every upload from a channel (e.g. an unofficial re-upload channel), for all titles. */
export async function blockChannel(channelId: string, channelTitle: string) {
  await requireAdmin();
  if (!/^[\w-]{10,40}$/.test(channelId)) return;
  await markChannel('blocked', channelId, channelTitle);
  await logActivity('Blocked YouTube channel', channelTitle);
}
/** Re-fetches ratings (OMDb), official videos (KinoCheck) and free sources (Watchmode) for one title. */
export async function refreshExtras(id: number): Promise<FormState> {
  await requireAdmin();
  const r = await enrichTitle(prisma, id).catch((e: Error) => ({ error: e.message }));
  if (!r) return fail('That title no longer exists.');
  if ('error' in r) return fail(r.error);
  const m = await prisma.media.findUnique({ where: { id }, select: { title: true } });
  await logActivity('Refreshed ratings, trailers and free sources', m?.title);
  refresh();
  const missing = [!process.env.OMDB_API_KEY && 'OMDB_API_KEY', !process.env.WATCHMODE_API_KEY && 'WATCHMODE_API_KEY'].filter(Boolean);
  return done(missing.length ? `Updated. Add ${missing.join(' and ')} for ratings and free sources.` : 'Ratings, trailers and free sources updated.');
}