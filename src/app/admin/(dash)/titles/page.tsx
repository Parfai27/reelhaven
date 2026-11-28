import { requireAdmin } from '@/lib/admin/auth';
import Link from 'next/link';
import { connection } from 'next/server';
import { Plus } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/generated/prisma/client';
import { ANIME, CARTOON } from '@/lib/queries';
import { PageHeader } from '../../_components/ui';
import { btn, inputCls } from '../../_components/styles';
import { TitlesTable } from './TitlesTable';

export const metadata = { title: 'Titles' };

const PAGE = 50;

type SP = Record<string, string | undefined>;

export default async function TitlesPage({ searchParams }: { searchParams: Promise<SP> }) {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? '';
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.MediaWhereInput = {
    ...(q && { title: { contains: q, mode: 'insensitive' } }),
    ...(sp.type === 'MOVIE' || sp.type === 'SERIES' ? { type: sp.type } : {}),
    ...(sp.kind === 'anime' && ANIME),
    ...(sp.kind === 'cartoon' && { AND: [CARTOON] }),
    ...(sp.streams === 'yes' && { sources: { some: {} } }),
    ...(sp.streams === 'no' && { sources: { none: {} } }),
    ...(sp.flag === 'featured' && { isFeatured: true }),
    ...(sp.flag === 'trending' && { isTrending: true }),
    ...(sp.flag === 'locked' && { locked: true }),
    ...(sp.flag === 'noposter' && { posterUrl: null }),
  };
  const orderBy: Prisma.MediaOrderByWithRelationInput =
    sp.sort === 'az' ? { title: 'asc' }
    : sp.sort === 'popular' ? { popularity: 'desc' }
    : sp.sort === 'year' ? { releaseYear: 'desc' }
    : sp.sort === 'added' ? { createdAt: 'desc' }
    : { updatedAt: 'desc' };

  const [total, rows] = await Promise.all([
    prisma.media.count({ where }),
    prisma.media.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: {
        id: true, slug: true, title: true, type: true, releaseYear: true, posterUrl: true, status: true,
        isFeatured: true, isTrending: true, locked: true, tmdbId: true, credit: true, updatedAt: true,
        _count: { select: { sources: true } },
      },
    }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const link = (patch: SP) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/admin/titles${p.size ? `?${p}` : ''}`;
  };
  const sel = 'h-10 rounded-xl border border-line bg-bg px-3 text-sm';

  return (
    <>
      <PageHeader
        title="Titles"
        description={`${total.toLocaleString()} ${total === 1 ? 'title' : 'titles'} match. Click a title to edit it and manage its servers.`}
        actions={
          <Link href="/admin/titles/new" className={btn('primary')}>
            <Plus className="h-4 w-4" /> Add title
          </Link>
        }
      />

      {sp.deleted && <p className="mb-4 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 dark:text-emerald-400">Title deleted.</p>}

      <form className="mb-5 flex flex-wrap items-center gap-2" action="/admin/titles">
        <input name="q" defaultValue={q} placeholder="Search by title" aria-label="Search by title" className={`${inputCls} w-full sm:w-64`} />
        <select name="type" defaultValue={sp.type ?? ''} aria-label="Type" className={sel}>
          <option value="">Movies and series</option>
          <option value="MOVIE">Movies</option>
          <option value="SERIES">Series</option>
        </select>
        <select name="kind" defaultValue={sp.kind ?? ''} aria-label="Animation" className={sel}>
          <option value="">Any style</option>
          <option value="anime">Anime</option>
          <option value="cartoon">Cartoons</option>
        </select>
        <select name="streams" defaultValue={sp.streams ?? ''} aria-label="Servers" className={sel}>
          <option value="">With or without servers</option>
          <option value="yes">Playable here</option>
          <option value="no">No servers</option>
        </select>
        <select name="flag" defaultValue={sp.flag ?? ''} aria-label="Status" className={sel}>
          <option value="">Any status</option>
          <option value="featured">Pinned to banner</option>
          <option value="trending">Trending</option>
          <option value="locked">Locked edits</option>
          <option value="noposter">Missing poster</option>
        </select>
        <select name="sort" defaultValue={sp.sort ?? ''} aria-label="Sort" className={sel}>
          <option value="">Recently updated</option>
          <option value="added">Recently added</option>
          <option value="popular">Most popular</option>
          <option value="year">Newest release</option>
          <option value="az">A to Z</option>
        </select>
        <button className={btn('ghost')}>Apply</button>
        {Object.values(sp).some(Boolean) && (
          <Link href="/admin/titles" className="text-sm font-medium text-accent hover:underline">Clear</Link>
        )}
      </form>

      <TitlesTable
        rows={rows.map((r) => ({
          id: r.id,
          slug: r.slug,
          title: r.title,
          type: r.type,
          year: r.releaseYear,
          posterUrl: r.posterUrl,
          status: r.status,
          featured: r.isFeatured,
          trending: r.isTrending,
          locked: r.locked,
          source: r.credit ? 'Open film' : r.tmdbId ? 'TMDB' : 'Manual',
          servers: r._count.sources,
        }))}
      />

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
          <span className="text-muted">Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link href={link({ page: String(page - 1) })} className={btn('ghost')}>Previous</Link>}
            {page < pages && <Link href={link({ page: String(page + 1) })} className={btn('ghost')}>Next</Link>}
          </div>
        </nav>
      )}
    </>
  );
}
