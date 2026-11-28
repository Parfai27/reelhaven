import Link from 'next/link';
import { connection } from 'next/server';
import { AlertTriangle, CheckCircle2, Film, Plus, RefreshCw, Server } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { passwordSource, requireAdmin } from '@/lib/admin/auth';
import { ANIME, CARTOON } from '@/lib/queries';
import { Badge, Card, PageHeader, Stat, ago } from '../_components/ui';
import { btn } from '../_components/styles';

export const metadata = { title: 'Overview' };

export default async function OverviewPage() {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 864e5);

  const [
    total, movies, series, anime, cartoons, episodes, playable, streams, failing, unchecked,
    newEpisodes, upcoming, featured, locked, noPoster, lastSync, recentLogs, recentTitles, pw,
  ] = await Promise.all([
    prisma.media.count(),
    prisma.media.count({ where: { type: 'MOVIE' } }),
    prisma.media.count({ where: { type: 'SERIES' } }),
    prisma.media.count({ where: ANIME }),
    prisma.media.count({ where: CARTOON }),
    prisma.episode.count(),
    prisma.media.count({ where: { sources: { some: {} } } }),
    prisma.mediaSource.count(),
    prisma.mediaSource.count({ where: { lastStatus: 'error' } }),
    prisma.mediaSource.count({ where: { lastStatus: null } }),
    prisma.episode.count({ where: { airDate: { gte: weekAgo, lte: now } } }),
    prisma.episode.count({ where: { airDate: { gt: now, lte: new Date(now.getTime() + 7 * 864e5) } } }),
    prisma.media.count({ where: { isFeatured: true } }),
    prisma.media.count({ where: { locked: true } }),
    prisma.media.count({ where: { posterUrl: null } }),
    prisma.syncRun.findFirst({ orderBy: { startedAt: 'desc' } }),
    prisma.adminLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
    prisma.media.findMany({ orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, title: true, type: true, createdAt: true } }),
    passwordSource(),
  ]);

  const syncStale = !lastSync || now.getTime() - lastSync.startedAt.getTime() > 36 * 3600e3;
  const alerts = [
    failing > 0 && { text: `${failing} ${failing === 1 ? 'server is' : 'servers are'} failing their health check.`, href: '/admin/servers?status=error', cta: 'Review servers' },
    syncStale && { text: lastSync ? `The catalogue hasn’t synced since ${ago(lastSync.startedAt)}.` : 'The catalogue has never been synced from the dashboard.', href: '/admin/sync', cta: 'Run sync' },
    lastSync && !lastSync.ok && lastSync.finishedAt && { text: `The last sync finished with ${lastSync.failed} errors.`, href: '/admin/sync', cta: 'See details' },
    pw === 'env' && process.env.ADMIN_SECRET && process.env.ADMIN_SECRET.length < 16 && { text: 'Your admin password is short. Choose a longer one.', href: '/admin/settings', cta: 'Change password' },
    !process.env.TMDB_API_KEY && { text: 'TMDB_API_KEY is missing, so sync and import won’t work.', href: '/admin/settings', cta: 'See settings' },
  ].filter(Boolean) as { text: string; href: string; cta: string }[];

  return (
    <>
      <PageHeader
        title="Overview"
        description="Everything on Reelhaven at a glance."
        actions={
          <>
            <Link href="/admin/titles/new" className={btn('primary')}>
              <Plus className="h-4 w-4" /> Add title
            </Link>
            <Link href="/admin/sync" className={btn('ghost')}>
              <RefreshCw className="h-4 w-4" /> Sync catalogue
            </Link>
          </>
        }
      />

      {alerts.length > 0 ? (
        <div className="mb-8 space-y-2">
          {alerts.map((a) => (
            <div key={a.text} className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500" />
              <span className="flex-1">{a.text}</span>
              <Link href={a.href} className="font-semibold text-accent hover:underline">{a.cta}</Link>
            </div>
          ))}
        </div>
      ) : (
        <div className="mb-8 flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm">
          <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Everything looks healthy.
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Titles" value={total.toLocaleString()} hint={`${movies} movies, ${series} series`} href="/admin/titles" />
        <Stat label="Anime and cartoons" value={(anime + cartoons).toLocaleString()} hint={`${anime} anime, ${cartoons} cartoons`} href="/admin/titles?kind=anime" />
        <Stat label="Episodes" value={episodes.toLocaleString()} hint={`${newEpisodes} aired this week, ${upcoming} next week`} />
        <Stat label="Playable here" value={playable} hint={`${streams} servers in total`} href="/admin/titles?streams=yes" />
        <Stat label="Failing servers" value={failing} tone={failing ? 'bad' : 'good'} hint={unchecked ? `${unchecked} not checked yet` : 'All checked'} href="/admin/servers?status=error" />
        <Stat label="Pinned to banner" value={featured} hint="Shown first on the home page" href="/admin/banner" />
        <Stat label="Locked titles" value={locked} hint="Sync keeps your edits" href="/admin/titles?flag=locked" />
        <Stat label="Missing posters" value={noPoster} tone={noPoster ? 'bad' : 'default'} hint="Generated art is shown" href="/admin/titles?flag=noposter" />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        <Card
          title="Last catalogue sync"
          className="xl:col-span-1"
          actions={<Link href="/admin/sync" className="text-sm font-semibold text-accent hover:underline">History</Link>}
        >
          {lastSync ? (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-muted">Started</dt><dd className="font-medium">{ago(lastSync.startedAt)}</dd></div>
              <div><dt className="text-muted">Result</dt><dd>{!lastSync.finishedAt ? <Badge tone="warn">Running</Badge> : lastSync.ok ? <Badge tone="good">Success</Badge> : <Badge tone="bad">{lastSync.failed} errors</Badge>}</dd></div>
              <div><dt className="text-muted">Movies</dt><dd className="font-medium">{lastSync.movies}</dd></div>
              <div><dt className="text-muted">Series</dt><dd className="font-medium">{lastSync.series}</dd></div>
              <div><dt className="text-muted">Episodes</dt><dd className="font-medium">{lastSync.episodes}</dd></div>
              <div><dt className="text-muted">Started by</dt><dd className="font-medium capitalize">{lastSync.trigger}</dd></div>
            </dl>
          ) : (
            <p className="text-sm text-muted">No sync recorded yet. Runs from the daily schedule and this dashboard appear here.</p>
          )}
        </Card>

        <Card title="Recently added" className="xl:col-span-1">
          <ul className="divide-y divide-line">
            {recentTitles.map((t) => (
              <li key={t.id}>
                <Link href={`/admin/titles/${t.id}`} className="flex items-center gap-3 py-2.5 text-sm hover:text-accent">
                  <Film className="h-4 w-4 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate font-medium">{t.title}</span>
                  <span className="shrink-0 text-xs text-muted">{ago(t.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title="Recent activity"
          className="xl:col-span-1"
          actions={<Link href="/admin/activity" className="text-sm font-semibold text-accent hover:underline">All activity</Link>}
        >
          {recentLogs.length === 0 ? (
            <p className="text-sm text-muted">Nothing yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentLogs.map((l) => (
                <li key={l.id} className="text-sm">
                  <p className="font-medium">{l.action}</p>
                  <p className="truncate text-xs text-muted">{[l.detail, ago(l.createdAt)].filter(Boolean).join(' · ')}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Quick actions" className="mt-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { href: '/admin/titles/new', label: 'Import a title from TMDB', Icon: Plus },
            { href: '/admin/servers', label: 'Check all servers', Icon: Server },
            { href: '/admin/banner', label: 'Choose banner titles', Icon: Film },
            { href: '/admin/settings', label: 'Change password', Icon: RefreshCw },
          ].map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-3 rounded-xl border border-line p-4 text-sm font-medium hover:border-accent/60 hover:bg-surface-2">
              <Icon className="h-5 w-5 text-accent" /> {label}
            </Link>
          ))}
        </div>
      </Card>
    </>
  );
}
