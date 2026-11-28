import { isAdmin, requireAdmin } from '@/lib/admin/auth';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { ExternalLink, Trash2 } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { Badge, Card, PageHeader, ago } from '../../../_components/ui';
import { ActionButton } from '../../../_components/client';
import { btn } from '../../../_components/styles';
import { deleteTitle, refreshExtras, refreshFromTmdb } from '../../../actions';
import { TitleForm } from '../TitleForm';
import { StreamsManager } from './StreamsManager';
import { TitleYouTube } from './TitleYouTube';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props) {
  if (!(await isAdmin())) return { title: 'Admin' };
  const m = await prisma.media.findUnique({ where: { id: Number((await params).id) || 0 }, select: { title: true } });
  return { title: m?.title ?? 'Title' };
}

export default async function EditTitlePage({ params, searchParams }: Props) {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const id = Number((await params).id);
  const sp = await searchParams;
  if (!Number.isInteger(id)) notFound();

  const media = await prisma.media.findUnique({
    where: { id },
    include: {
      sources: {
        orderBy: [{ episodeId: 'asc' }, { priority: 'asc' }, { id: 'asc' }],
        include: { episode: { select: { seasonNumber: true, episodeNumber: true, title: true } } },
      },
      episodes: { orderBy: [{ seasonNumber: 'asc' }, { episodeNumber: 'asc' }], select: { id: true, seasonNumber: true, episodeNumber: true, title: true } },
    },
  });
  if (!media) notFound();

  const isSeries = media.type === 'SERIES';
  const seasons = new Map<number, number>();
  media.episodes.forEach((e) => seasons.set(e.seasonNumber, (seasons.get(e.seasonNumber) ?? 0) + 1));
  const seasonList = (Array.isArray(media.seasons) ? (media.seasons as { number: number; episodeCount: number }[]) : []);

  return (
    <>
      <PageHeader
        title={media.title}
        back={{ href: '/admin/titles', label: 'Titles' }}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge>{isSeries ? 'Series' : 'Movie'}</Badge>
            <Badge>{media.releaseYear}</Badge>
            {media.tmdbId ? <Badge tone="accent">TMDB {media.tmdbId}</Badge> : <Badge>Manual</Badge>}
            {media.locked && <Badge tone="warn">Locked</Badge>}
            {media.isFeatured && <Badge tone="accent">On banner</Badge>}
            <span className="text-xs">Synced {ago(media.syncedAt)}</span>
          </span>
        }
        actions={
          <>
            <a href={`/title/${media.slug}`} target="_blank" rel="noreferrer" className={btn('ghost')}>
              <ExternalLink className="h-4 w-4" /> View on site
            </a>
            {media.tmdbId && (
              <ActionButton action={refreshExtras.bind(null, media.id)}>Refresh ratings and trailers</ActionButton>
            )}
            {media.tmdbId && (
              <ActionButton
                action={refreshFromTmdb.bind(null, media.id)}
                confirm={media.locked ? 'This replaces your edited text and images with TMDB’s. Continue?' : undefined}
              >
                Refresh from TMDB
              </ActionButton>
            )}
          </>
        }
      />

      {(sp.imported || sp.created) && (
        <p className="mb-6 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 dark:text-emerald-400">
          {sp.imported ? 'Imported. Add a server below if you have the rights to stream it.' : 'Created. Now add a server so people can watch it.'}
        </p>
      )}

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card title="Details">
          <TitleForm
            mode="edit"
            values={{
              id: media.id,
              title: media.title,
              type: media.type,
              releaseYear: media.releaseYear,
              runtime: media.runtime,
              tagline: media.tagline,
              overview: media.overview,
              genres: media.genres,
              language: media.language,
              country: media.country,
              posterUrl: media.posterUrl,
              backdropUrl: media.backdropUrl,
              trailerKey: media.trailerKey,
              credit: media.credit,
              status: media.status,
              locked: media.locked,
              isFeatured: media.isFeatured,
              isTrending: media.isTrending,
              fromTmdb: Boolean(media.tmdbId),
            }}
          />
        </Card>

        <div className="space-y-6">
          <div id="servers" className="scroll-mt-6">
            <StreamsManager
              mediaId={media.id}
              isSeries={isSeries}
              episodes={media.episodes.map((e) => ({ id: e.id, s: e.seasonNumber, e: e.episodeNumber, title: e.title }))}
              streams={media.sources.map((s) => ({
                id: s.id,
                server: s.server,
                priority: s.priority,
                provider: s.provider,
                quality: s.quality,
                streamUrl: s.streamUrl,
                license: s.license,
                lastStatus: s.lastStatus,
                lastError: s.lastError,
                lastCheckedAt: s.lastCheckedAt?.toISOString() ?? null,
                episode: s.episode ? { s: s.episode.seasonNumber, e: s.episode.episodeNumber, title: s.episode.title } : null,
              }))}
            />
          </div>

          <Card
            title="Find on YouTube"
            description={
              isSeries
                ? 'Pick an episode, then search for an official full upload to add as a server.'
                : 'Search for an official full-length upload to add as a server.'
            }
          >
            <TitleYouTube
              mediaId={media.id}
              isSeries={isSeries}
              episodes={media.episodes.map((e) => ({ id: e.id, s: e.seasonNumber, e: e.episodeNumber, title: e.title }))}
            />
          </Card>

          {isSeries && (
            <Card title="Episodes" description="The sync saves the current seasons; older ones load when someone opens them on the site.">
              {seasonList.length === 0 && seasons.size === 0 ? (
                <p className="text-sm text-muted">No episodes yet.</p>
              ) : (
                <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                  {(seasonList.length ? seasonList.map((s) => s.number) : [...seasons.keys()]).map((n) => {
                    const stored = seasons.get(n) ?? 0;
                    const total = seasonList.find((s) => s.number === n)?.episodeCount ?? stored;
                    return (
                      <li key={n} className="rounded-xl border border-line px-3 py-2">
                        <p className="font-medium">{n === 0 ? 'Specials' : `Season ${n}`}</p>
                        <p className="text-xs text-muted">{stored} of {total} saved</p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          )}

          <Card title="Danger zone">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">Deleting removes the title, its episodes and all its servers. Viewers’ saved lists simply skip it.</p>
              <ActionButton
                variant="danger"
                action={deleteTitle.bind(null, media.id)}
                confirm={`Delete “${media.title}” with its episodes and servers? This can’t be undone.`}
              >
                <Trash2 className="h-4 w-4" /> Delete title
              </ActionButton>
            </div>
          </Card>
        </div>
      </div>

      <p className="mt-8 text-xs text-muted">
        Added {ago(media.createdAt)}, last changed {ago(media.updatedAt)}.{' '}
        <Link href="/admin/activity" className="text-accent hover:underline">See activity</Link>
      </p>
    </>
  );
}
