/**
 * Optional: fills in posters, backdrops, ratings and episode details from TMDB.
 * Needs TMDB_API_KEY in .env (free at themoviedb.org/settings/api). Run: npm run enrich
 *
 * A match is only used when it really is the same title: same name, same year (±1),
 * and for films a runtime within 5 minutes of ours. Short, common titles like "Hero"
 * would otherwise pick up the poster of an unrelated feature film.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const KEY = process.env.TMDB_API_KEY;
const BASE = process.env.TMDB_BASE_URL ?? 'https://api.themoviedb.org/3';
const IMG = process.env.TMDB_IMAGE_BASE ?? 'https://image.tmdb.org/t/p';
const FORCE = process.argv.includes('--force');

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

type SearchHit = { id: number; title?: string; name?: string; original_title?: string; original_name?: string; release_date?: string; first_air_date?: string };
type Details = {
  id: number;
  runtime?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average?: number;
  vote_count?: number;
  status?: string;
  videos?: { results: { site: string; type: string; key: string; official?: boolean }[] };
};
type Season = { episodes: { episode_number: number; name: string; overview: string; runtime?: number; still_path?: string | null; air_date?: string | null }[] };

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${BASE}${path}`);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  // v4 read tokens are long JWTs and go in a header; v3 keys go in the query string.
  const bearer = KEY!.length > 60;
  if (!bearer) url.searchParams.set('api_key', KEY!);
  const res = await fetch(url, { headers: bearer ? { Authorization: `Bearer ${KEY}` } : {} });
  if (res.status === 401) throw new Error('TMDB rejected the key. Check TMDB_API_KEY in .env.');
  if (!res.ok) throw new Error(`TMDB ${res.status} for ${path}`);
  return res.json() as Promise<T>;
}

const norm = (s = '') => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');

async function main() {
  if (!KEY) {
    console.log('TMDB_API_KEY is empty in .env, so there is nothing to enrich. Posters stay generated.');
    return;
  }

  const titles = await prisma.media.findMany({ include: { episodes: true } });
  let updated = 0;

  for (const m of titles) {
    if (m.tmdbId && m.posterUrl && !FORCE) {
      console.log(`  already done: ${m.title}`);
      continue;
    }
    const isMovie = m.type === 'MOVIE';
    const kind = isMovie ? 'movie' : 'tv';

    const { results } = await tmdb<{ results: SearchHit[] }>(`/search/${kind}`, { query: m.title });
    const candidates = results.filter((r) => {
      const names = [r.title, r.name, r.original_title, r.original_name].map(norm);
      const year = Number((r.release_date ?? r.first_air_date ?? '').slice(0, 4));
      return names.includes(norm(m.title)) && Math.abs(year - m.releaseYear) <= 1;
    });

    let match: Details | null = null;
    for (const c of candidates.slice(0, 5)) {
      const d = await tmdb<Details>(`/${kind}/${c.id}`, { append_to_response: 'videos' });
      if (isMovie && m.runtime && d.runtime && Math.abs(d.runtime - m.runtime) > 5) continue;
      match = d;
      break;
    }

    if (!match) {
      console.log(`  no confident match, kept generated art: ${m.title}`);
      continue;
    }

    const trailer =
      match.videos?.results.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ??
      match.videos?.results.find((v) => v.site === 'YouTube' && v.type === 'Trailer');

    await prisma.media.update({
      where: { id: m.id },
      data: {
        tmdbId: match.id,
        posterUrl: match.poster_path ? `${IMG}/w500${match.poster_path}` : m.posterUrl,
        backdropUrl: match.backdrop_path ? `${IMG}/w1280${match.backdrop_path}` : m.backdropUrl,
        rating: match.vote_count && match.vote_count >= 20 ? Number((match.vote_average ?? 0).toFixed(1)) : m.rating,
        trailerKey: m.trailerKey ?? trailer?.key ?? null,
      },
    });

    if (!isMovie) {
      const seasons = [...new Set(m.episodes.map((e) => e.seasonNumber))];
      for (const s of seasons) {
        const season = await tmdb<Season>(`/tv/${match.id}/season/${s}`).catch(() => null);
        for (const ep of season?.episodes ?? []) {
          const ours = m.episodes.find((e) => e.seasonNumber === s && e.episodeNumber === ep.episode_number);
          if (!ours) continue;
          await prisma.episode.update({
            where: { id: ours.id },
            data: {
              stillUrl: ep.still_path ? `${IMG}/w500${ep.still_path}` : ours.stillUrl,
              airDate: ep.air_date ? new Date(ep.air_date) : ours.airDate,
              runtime: ours.runtime ?? ep.runtime ?? null,
            },
          });
        }
      }
    }

    updated++;
    console.log(`  matched: ${m.title} -> TMDB ${match.id}`);
  }

  console.log(`Done. ${updated} of ${titles.length} titles updated.`);
}

main()
  .catch((e) => {
    console.error((e as Error).message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
