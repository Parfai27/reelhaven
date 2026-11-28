import { requireAdmin } from '@/lib/admin/auth';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { Pin, PinOff } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { Card, Empty, PageHeader } from '../../_components/ui';
import { ActionButton } from '../../_components/client';
import { setFlag } from '../../actions';

export const metadata = { title: 'Home banner' };

export default async function BannerPage() {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const now = new Date();
  const [pinned, candidates] = await Promise.all([
    prisma.media.findMany({
      where: { isFeatured: true },
      orderBy: { updatedAt: 'desc' },
      select: { id: true, title: true, releaseYear: true, backdropUrl: true, type: true },
    }),
    prisma.media.findMany({
      where: {
        isFeatured: false,
        backdropUrl: { not: null },
        OR: [{ releaseDate: { gte: new Date(now.getTime() - 180 * 864e5), lte: now } }, { type: 'SERIES', newEpisodes: { gt: 0 } }],
      },
      orderBy: { popularity: 'desc' },
      take: 16,
      select: { id: true, title: true, releaseYear: true, backdropUrl: true, type: true, isTrending: true },
    }),
  ]);
  const autoSlots = Math.max(0, 8 - pinned.length);

  const Tile = ({ t, pinnedTile, dim }: { t: (typeof pinned)[number]; pinnedTile: boolean; dim?: boolean }) => (
    <li className={`overflow-hidden rounded-xl border border-line bg-bg ${dim ? 'opacity-60' : ''}`}>
      <div className="relative aspect-video bg-surface-2">
        {t.backdropUrl && <Image src={t.backdropUrl} alt="" fill sizes="320px" unoptimized className="object-cover" />}
      </div>
      <div className="flex items-center gap-2 p-3">
        <div className="min-w-0 flex-1">
          <Link href={`/admin/titles/${t.id}`} className="block truncate text-sm font-semibold hover:text-accent">{t.title}</Link>
          <p className="text-xs text-muted">{t.releaseYear}, {t.type === 'SERIES' ? 'Series' : 'Movie'}</p>
        </div>
        <ActionButton
          variant={pinnedTile ? 'ghost' : 'primary'}
          className="h-9 px-3"
          action={setFlag.bind(null, t.id, 'isFeatured', !pinnedTile)}
          success={pinnedTile ? 'Unpinned.' : 'Pinned to the banner.'}
        >
          {pinnedTile ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}
          {pinnedTile ? 'Unpin' : 'Pin'}
        </ActionButton>
      </div>
    </li>
  );

  return (
    <>
      <PageHeader
        title="Home banner"
        description="The slideshow at the top of the home page shows up to 8 titles: pinned ones first, then the most popular recent releases. Titles need a backdrop image to appear."
      />

      <Card title={`Pinned (${pinned.length})`} description="Always shown first, newest pin first." className="mb-6">
        {pinned.length === 0 ? (
          <Empty>Nothing pinned. The banner fills itself with popular recent titles.</Empty>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {pinned.map((t) => <Tile key={t.id} t={t} pinnedTile />)}
          </ul>
        )}
        {pinned.some((p) => !p.backdropUrl) && (
          <p className="mt-3 text-sm text-heart">Some pinned titles have no backdrop image, so they’re skipped. Add one in the title editor.</p>
        )}
      </Card>

      <Card
        title="Suggested by popularity"
        description={autoSlots ? `The top ${autoSlots} fill the remaining slots automatically. Pin any to keep it.` : 'All 8 slots are pinned, so these won’t show unless you unpin something.'}
      >
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {candidates.map((t, i) => (
            <Tile key={t.id} t={t} pinnedTile={false} dim={i >= autoSlots} />
          ))}
        </ul>
      </Card>
    </>
  );
}
