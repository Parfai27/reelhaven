'use server';

import { createHash, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { slugify } from '@/lib/format';
import { youTubeId } from '@/lib/youtube';

const COOKIE = 'rh_admin';

function digest(s: string) {
  return createHash('sha256').update(s).digest();
}

export async function isAdmin() {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || secret.length < 16) return false;
  const token = (await cookies()).get(COOKIE)?.value;
  return Boolean(token) && timingSafeEqual(digest(token!), digest(secret));
}

async function requireAdmin() {
  if (!(await isAdmin())) redirect('/admin');
}

export async function signIn(_prev: string | null, form: FormData): Promise<string | null> {
  const secret = process.env.ADMIN_SECRET;
  const given = String(form.get('secret') ?? '');
  if (!secret || secret.length < 16) return 'Set ADMIN_SECRET in .env (16+ characters) first.';
  if (!timingSafeEqual(digest(given), digest(secret))) return 'That key is not correct.';
  (await cookies()).set(COOKIE, given, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 8,
  });
  redirect('/admin');
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
  redirect('/admin');
}

/** Empty form fields are dropped before parsing, so optional links arrive as undefined. */
const blankToUndefined = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? undefined : v);
const optionalUrl = z.preprocess(blankToUndefined, z.string().trim().url('Use a full https:// link.').optional());

/**
 * A direct video file or HLS playlist on storage you control (R2, Bunny, S3, Mux…).
 * Web pages and embedded third-party players are not accepted.
 */
const streamUrl = z
  .string()
  .trim()
  .url('Use a full https:// link.')
  .refine((u) => u.startsWith('https://') || u.startsWith('http://localhost'), 'Use an https:// link.')
  .refine((u) => /\.(m3u8|mp4|webm)$/i.test(new URL(u).pathname), 'Use a direct .m3u8, .mp4 or .webm file, not a web page or embed.');

const NewTitle = z.object({
  title: z.string().trim().min(1, 'Add a title.').max(200),
  type: z.enum(['MOVIE', 'SERIES']),
  releaseYear: z.coerce.number().int().min(1880).max(2100),
  runtime: z.coerce.number().int().min(0).max(1000).optional(),
  tagline: z.string().trim().max(200).optional(),
  overview: z.string().trim().max(4000).optional(),
  genres: z.string().trim().max(300),
  language: z.string().trim().min(1).max(60),
  country: z.string().trim().min(1).max(60),
  posterUrl: optionalUrl,
  backdropUrl: optionalUrl,
  streamUrl: z.preprocess(blankToUndefined, streamUrl.optional()),
  quality: z.enum(['UHD_4K', 'FHD_1080P', 'HD_720P', 'SD_480P']),
  license: z.string().trim().min(1, 'Add the licence, e.g. CC BY 4.0 or Public domain.').max(80),
  season: z.coerce.number().int().min(1).max(100).optional(),
  episode: z.coerce.number().int().min(1).max(1000).optional(),
  episodeTitle: z.string().trim().max(200).optional(),
});

export async function addTitle(_prev: string | null, form: FormData): Promise<string | null> {
  await requireAdmin();
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => v !== ''));
  const parsed = NewTitle.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => i.message).join(' ');
  const d = parsed.data;

  const slug = slugify(d.title, d.releaseYear);
  const media = await prisma.media.upsert({
    where: { slug },
    update: {},
    create: {
      slug,
      title: d.title,
      type: d.type,
      releaseYear: d.releaseYear,
      runtime: d.runtime,
      tagline: d.tagline,
      overview: d.overview,
      genres: d.genres.split(',').map((g) => g.trim()).filter(Boolean),
      language: d.language,
      country: d.country,
      posterUrl: d.posterUrl,
      backdropUrl: d.backdropUrl,
    },
  });

  if (d.streamUrl) {
    let episodeId: number | null = null;
    if (d.type === 'SERIES') {
      if (!d.season || !d.episode) return 'For a series, add the season and episode number of this stream.';
      const ep = await prisma.episode.upsert({
        where: { mediaId_seasonNumber_episodeNumber: { mediaId: media.id, seasonNumber: d.season, episodeNumber: d.episode } },
        update: {},
        create: { mediaId: media.id, seasonNumber: d.season, episodeNumber: d.episode, title: d.episodeTitle || `Episode ${d.episode}` },
      });
      episodeId = ep.id;
    }
    await prisma.mediaSource.create({
      data: { mediaId: media.id, episodeId, quality: d.quality, streamUrl: d.streamUrl, license: d.license },
    });
  }

  revalidatePath('/', 'layout');
  return `Saved ${d.title}.`;
}

export async function toggleFlag(form: FormData) {
  await requireAdmin();
  const id = Number(form.get('id'));
  const flag = form.get('flag');
  if (!Number.isInteger(id) || (flag !== 'isFeatured' && flag !== 'isTrending')) return;
  const media = await prisma.media.findUnique({ where: { id }, select: { isFeatured: true, isTrending: true } });
  if (!media) return;
  const next = !media[flag];
  if (flag === 'isFeatured' && next) {
    await prisma.media.updateMany({ data: { isFeatured: false } });
  }
  await prisma.media.update({ where: { id }, data: { [flag]: next } });
  revalidatePath('/', 'layout');
}

export async function deleteTitle(form: FormData) {
  await requireAdmin();
  const id = Number(form.get('id'));
  if (!Number.isInteger(id)) return;
  await prisma.media.delete({ where: { id } });
  revalidatePath('/', 'layout');
}

const NewStream = z.object({
  mediaId: z.coerce.number().int(),
  server: z.string().trim().min(1, 'Name the server, e.g. Main or Backup.').max(40),
  priority: z.coerce.number().int().min(0).max(99).default(0),
  quality: z.enum(['UHD_4K', 'FHD_1080P', 'HD_720P', 'SD_480P']),
  // A direct file on your storage, or an official YouTube upload.
  streamUrl: z.string().trim().refine(
    (u) => youTubeId(u) !== null || streamUrl.safeParse(u).success,
    'Use a direct https:// .m3u8, .mp4 or .webm file, or an official YouTube video link. Web pages and other sites’ players are not accepted.'
  ),
  subtitlesUrl: optionalUrl,
  license: z.string().trim().min(1, 'Add the licence for this copy.').max(80),
  season: z.coerce.number().int().min(1).max(100).optional(),
  episode: z.coerce.number().int().min(1).max(5000).optional(),
  rights: z.literal('on', { error: 'Confirm you have the right to stream this file.' }),
});

export async function addStream(_prev: string | null, form: FormData): Promise<string | null> {
  await requireAdmin();
  const raw = Object.fromEntries([...form.entries()].filter(([, v]) => v !== ''));
  const parsed = NewStream.safeParse(raw);
  if (!parsed.success) return parsed.error.issues.map((i) => i.message).join(' ');
  const d = parsed.data;

  const media = await prisma.media.findUnique({ where: { id: d.mediaId }, select: { id: true, type: true } });
  if (!media) return 'That title no longer exists.';

  let episodeId: number | null = null;
  if (media.type === 'SERIES') {
    if (!d.season || !d.episode) return 'For a series, add the season and episode number.';
    const ep = await prisma.episode.upsert({
      where: { mediaId_seasonNumber_episodeNumber: { mediaId: media.id, seasonNumber: d.season, episodeNumber: d.episode } },
      update: {},
      create: { mediaId: media.id, seasonNumber: d.season, episodeNumber: d.episode, title: `Episode ${d.episode}` },
    });
    episodeId = ep.id;
  }

  const ytId = youTubeId(d.streamUrl);
  await prisma.mediaSource.create({
    data: {
      mediaId: media.id,
      episodeId,
      provider: ytId ? 'youtube' : 'file',
      server: d.server,
      priority: d.priority,
      quality: d.quality,
      streamUrl: ytId ? `https://www.youtube.com/watch?v=${ytId}` : d.streamUrl,
      subtitlesUrl: ytId ? undefined : d.subtitlesUrl,
      license: d.license,
    },
  });
  revalidatePath('/', 'layout');
  return `Added ${d.server}.`;
}

export async function deleteStream(form: FormData) {
  await requireAdmin();
  const id = Number(form.get('id'));
  if (!Number.isInteger(id)) return;
  await prisma.mediaSource.delete({ where: { id } }).catch(() => null);
  revalidatePath('/', 'layout');
}

/** Moves a stream one place up or down in its server order. */
export async function moveStream(form: FormData) {
  await requireAdmin();
  const id = Number(form.get('id'));
  const dir = form.get('dir') === 'up' ? -1 : 1;
  const source = await prisma.mediaSource.findUnique({ where: { id } });
  if (!source) return;
  await prisma.mediaSource.update({ where: { id }, data: { priority: Math.max(0, Math.min(99, source.priority + dir)) } });
  revalidatePath('/', 'layout');
}