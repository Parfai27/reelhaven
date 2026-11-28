import { requireAdmin } from '@/lib/admin/auth';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/generated/prisma/client';
import { ANIME, CARTOON } from '@/lib/queries';
import { DAILY_QUOTA, quotaUsed } from '@/lib/admin/youtube-finder';
import { Card, PageHeader } from '../../_components/ui';
import { btn, inputCls } from '../../_components/styles';
import { YouTubeFinder } from '../../_components/YouTubeFinder';

export const metadata = { title: 'YouTube finder' };

const PAGE = 15;

export default async function YouTubeFinderPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.trim();
  const released = new Date();
  released.setDate(released.getDate() - 120);

  const where: Prisma.MediaWhereInput = {
    type: 'MOVIE',
    sources: { none: {} },
    ...(q && { title: { contains: q, mode: 'insensitive' } }),
    ...(sp.kind === 'anime' && ANIME),
    ...(sp.kind === 'cartoon' && { AND: [CARTOON] }),
    ...(sp.kind === 'classic' && { releaseYear: { lt: 2000 } }),
    // Films still in cinemas or not out yet won't be on YouTube officially.
    ...(sp.kind !== 'all' && { releaseDate: { lt: released } }),
  };

  const [total, rows, used, searched] = await Promise.all([
    prisma.media.count({ where }),
    prisma.media.findMany({
      where,
      orderBy: { popularity: 'desc' },
      skip: (page - 1) * PAGE,
      take: PAGE,
      select: { id: true, title: true, releaseYear: true, runtime: true, posterUrl: true },
    }),
    quotaUsed(),
    prisma.youTubeSearch.findMany({ where: { episodeId: null }, select: { mediaId: true } }),
  ]);
  const searchedIds = new Set(searched.map((s) => s.mediaId));
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const hasKey = Boolean(process.env.YOUTUBE_API_KEY);
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/admin/youtube${p.size ? `?${p}` : ''}`;
  };

  return (
    <>
      <PageHeader
        title="YouTube finder"
        description="Find official full-length uploads of movies in your catalogue and add them as servers in one click. For series, use “Find on YouTube” in the title’s editor to search episode by episode."
      />

      {!hasKey && (
        <Card className="mb-6" title="Connect YouTube first">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-soft">
            <li>Open <a className="text-accent underline" href="https://console.cloud.google.com" target="_blank" rel="noreferrer">console.cloud.google.com</a> and create a project.</li>
            <li>APIs &amp; Services → Library → <strong>YouTube Data API v3</strong> → Enable.</li>
            <li>APIs &amp; Services → Credentials → Create credentials → <strong>API key</strong>. Restrict it to YouTube Data API v3.</li>
            <li>Add <code className="rounded bg-surface-2 px-1">YOUTUBE_API_KEY</code> to <code className="rounded bg-surface-2 px-1">.env</code> and to Vercel, then redeploy.</li>
          </ol>
        </Card>
      )}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <form action="/admin/youtube" className="flex flex-wrap gap-2">
          <input name="q" defaultValue={q} placeholder="Search movies" aria-label="Search movies" className={`${inputCls} w-56`} />
          <select name="kind" defaultValue={sp.kind ?? ''} aria-label="Which movies" className="h-10 rounded-xl border border-line bg-bg px-3 text-sm">
            <option value="">Released movies</option>
            <option value="classic">Classics (before 2000)</option>
            <option value="anime">Anime films</option>
            <option value="cartoon">Animated films</option>
            <option value="all">Everything, including new releases</option>
          </select>
          <button className={btn('ghost')}>Apply</button>
        </form>
        <span className="ml-auto text-sm text-muted">
          {total} movies without a server · Quota today {used.toLocaleString()} / {DAILY_QUOTA.toLocaleString()} (≈ {Math.floor((DAILY_QUOTA - used) / 101)} searches left)
        </span>
      </div>

      <ul className="space-y-4">
        {rows.map((m) => (
          <li key={m.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <div className="mb-3 flex items-center gap-3">
              <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-md bg-surface-2">
                {m.posterUrl && <Image src={m.posterUrl} alt="" fill sizes="44px" unoptimized className="object-cover" />}
              </span>
              <div className="min-w-0 flex-1">
                <Link href={`/admin/titles/${m.id}`} className="font-semibold hover:text-accent">{m.title}</Link>
                <p className="text-xs text-muted">
                  {m.releaseYear}{m.runtime ? `, ${m.runtime} min` : ''}{searchedIds.has(m.id) ? ', searched before' : ''}
                </p>
              </div>
            </div>
            {hasKey ? <YouTubeFinder mediaId={m.id} autoOpenCached={searchedIds.has(m.id)} /> : <p className="text-sm text-muted">Add a YouTube key to search.</p>}
          </li>
        ))}
        {rows.length === 0 && <li className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-muted">Every movie here already has a server.</li>}
      </ul>

      {pages > 1 && (
        <nav className="mt-6 flex items-center justify-between text-sm">
          <span className="text-muted">Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link className={btn('ghost')} href={href({ page: String(page - 1) })}>Previous</Link>}
            {page < pages && <Link className={btn('ghost')} href={href({ page: String(page + 1) })}>Next</Link>}
          </div>
        </nav>
      )}
    </>
  );
}
