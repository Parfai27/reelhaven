import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { QUALITY_LABEL, episodeCode } from '@/lib/format';
import { deleteStream, isAdmin, moveStream } from '../../actions';
import { AddStreamForm } from '../../forms';

export const metadata: Metadata = { title: 'Streams', robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }> };

export default async function StreamsPage({ params }: Props) {
  if (!(await isAdmin())) redirect('/admin');
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();

  const media = await prisma.media.findUnique({
    where: { id },
    select: {
      id: true, slug: true, title: true, type: true, releaseYear: true,
      sources: {
        orderBy: [{ episodeId: 'asc' }, { priority: 'asc' }, { quality: 'asc' }],
        include: { episode: { select: { seasonNumber: true, episodeNumber: true } } },
      },
    },
  });
  if (!media) notFound();

  const iconBtn = 'grid h-7 w-7 place-items-center rounded-full border border-line text-muted hover:text-ink';

  return (
    <main className="mx-auto max-w-5xl px-5 pt-8">
      <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Admin
      </Link>
      <h1 className="mt-3 font-display text-3xl font-bold">
        {media.title} <span className="font-normal text-muted">({media.releaseYear})</span>
      </h1>
      <p className="mt-1 text-sm text-muted">
        Each stream is one server. Viewers start on the top one and switch automatically if it fails.{' '}
        <Link href={`/title/${media.slug}`} className="text-accent hover:underline">View title</Link>
      </p>

      <section className="mt-8">
        <h2 className="font-display text-xl font-bold">Servers ({media.sources.length})</h2>
        {media.sources.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-line px-5 py-8 text-center text-sm text-muted">
            No streams yet, so this title has no Play button.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {media.sources.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {s.episode && <span className="mr-2 text-muted">{episodeCode(s.episode.seasonNumber, s.episode.episodeNumber)}</span>}
                    {s.server}
                    <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-xs">{s.provider === 'youtube' ? 'YouTube' : QUALITY_LABEL[s.quality]}</span>
                    <span className="ml-2 text-xs text-muted">Order {s.priority}</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted" title={s.streamUrl}>{s.streamUrl}</p>
                  <p className="text-xs text-muted">Licence: {s.license}</p>
                </div>
                <form action={moveStream}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="dir" value="up" />
                  <button className={iconBtn} aria-label="Play this server earlier"><ArrowUp className="h-3.5 w-3.5" /></button>
                </form>
                <form action={moveStream}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="dir" value="down" />
                  <button className={iconBtn} aria-label="Play this server later"><ArrowDown className="h-3.5 w-3.5" /></button>
                </form>
                <form action={deleteStream}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="h-7 rounded-full px-3 text-xs font-semibold text-heart hover:bg-heart/10">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold">Add a server</h2>
        <p className="mt-1 text-sm text-muted">
          Use a direct .m3u8, .mp4 or .webm link from storage you control (Cloudflare R2, Bunny Stream, Mux…),
          or an official YouTube upload from the studio’s or creator’s own channel. Links to web pages or other sites’ players are not accepted.
        </p>
        <div className="mt-5">
          <AddStreamForm mediaId={media.id} isSeries={media.type === 'SERIES'} nextPriority={media.sources.length} />
        </div>
      </section>
    </main>
  );
}
