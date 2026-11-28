import { requireAdmin } from '@/lib/admin/auth';
import Link from 'next/link';
import { connection } from 'next/server';
import { Trash2 } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import type { Prisma } from '@/generated/prisma/client';
import { Card, Empty, PageHeader, Stat, ago } from '../../_components/ui';
import { ActionButton, CheckAllButton, CheckOneButton, StatusDot } from '../../_components/client';
import { btn } from '../../_components/styles';
import { deleteStream } from '../../actions';

export const metadata = { title: 'Servers' };

const QUALITY: Record<string, string> = { UHD_4K: '4K', FHD_1080P: '1080p', HD_720P: '720p', SD_480P: '480p' };

export default async function ServersPage({ searchParams }: { searchParams: Promise<{ status?: string; type?: string }> }) {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const sp = await searchParams;
  const where: Prisma.MediaSourceWhereInput = {
    ...(sp.status === 'error' && { lastStatus: 'error' }),
    ...(sp.status === 'ok' && { lastStatus: 'ok' }),
    ...(sp.status === 'unchecked' && { lastStatus: null }),
    ...(sp.type === 'youtube' && { provider: 'youtube' }),
    ...(sp.type === 'file' && { provider: 'file' }),
  };

  const [total, ok, bad, unchecked, youtube, rows] = await Promise.all([
    prisma.mediaSource.count(),
    prisma.mediaSource.count({ where: { lastStatus: 'ok' } }),
    prisma.mediaSource.count({ where: { lastStatus: 'error' } }),
    prisma.mediaSource.count({ where: { lastStatus: null } }),
    prisma.mediaSource.count({ where: { provider: 'youtube' } }),
    prisma.mediaSource.findMany({
      where,
      orderBy: [{ lastStatus: 'asc' }, { mediaId: 'asc' }, { priority: 'asc' }],
      take: 300,
      include: {
        media: { select: { id: true, title: true } },
        episode: { select: { seasonNumber: true, episodeNumber: true } },
      },
    }),
  ]);

  const tab = (label: string, status?: string) => {
    const on = (sp.status ?? '') === (status ?? '');
    return (
      <Link
        href={status ? `/admin/servers?status=${status}` : '/admin/servers'}
        className={`h-9 rounded-full px-4 text-sm font-medium leading-9 ${on ? 'bg-ink text-bg' : 'border border-line text-ink-soft hover:text-ink'}`}
      >
        {label}
      </Link>
    );
  };

  return (
    <>
      <PageHeader
        title="Servers"
        description="Every stream on the site. Health checks confirm each link answers and is the right kind of video."
        actions={
          total > 0 && (
            <CheckAllButton variant="primary" label="Check all servers" />
          )
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Servers" value={total} hint={`${youtube} on YouTube, ${total - youtube} files`} />
        <Stat label="Working" value={ok} tone="good" href="/admin/servers?status=ok" />
        <Stat label="Failing" value={bad} tone={bad ? 'bad' : 'default'} href="/admin/servers?status=error" />
        <Stat label="Not checked" value={unchecked} href="/admin/servers?status=unchecked" />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {tab('All')}
        {tab('Failing', 'error')}
        {tab('Working', 'ok')}
        {tab('Not checked', 'unchecked')}
      </div>

      <Card>
        {rows.length === 0 ? (
          <Empty>
            {total === 0 ? (
              <>No servers yet. Open a title in <Link href="/admin/titles" className="text-accent hover:underline">Titles</Link> to add one.</>
            ) : (
              'No servers in this view.'
            )}
          </Empty>
        ) : (
          <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="border-b border-line text-left text-xs text-muted">
                <tr>
                  <th className="px-5 py-3 font-medium sm:px-6">Title</th>
                  <th className="py-3 pr-4 font-medium">Server</th>
                  <th className="py-3 pr-4 font-medium">Health</th>
                  <th className="py-3 pr-4 font-medium">Last checked</th>
                  <th className="py-3 pr-6" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((s) => (
                  <tr key={s.id} className="align-top">
                    <td className="px-5 py-3 sm:px-6">
                      <Link href={`/admin/titles/${s.media.id}#servers`} className="font-medium hover:text-accent">{s.media.title}</Link>
                      {s.episode && (
                        <span className="ml-2 text-xs text-muted">
                          S{String(s.episode.seasonNumber).padStart(2, '0')}E{String(s.episode.episodeNumber).padStart(2, '0')}
                        </span>
                      )}
                      <p className="mt-0.5 max-w-xs truncate text-xs text-muted" title={s.streamUrl}>{s.streamUrl}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="font-medium">{s.server}</span>
                      <span className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent">
                        {s.provider === 'youtube' ? 'YouTube' : QUALITY[s.quality]}
                      </span>
                      <p className="text-xs text-muted">Order {s.priority}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusDot status={s.lastStatus} />
                      {s.lastError && <p className="mt-0.5 max-w-[16rem] text-xs text-heart">{s.lastError}</p>}
                    </td>
                    <td className="py-3 pr-4 text-xs text-muted">{ago(s.lastCheckedAt)}</td>
                    <td className="py-3 pr-6">
                      <div className="flex justify-end gap-1">
                        <CheckOneButton id={s.id} provider={s.provider} url={s.streamUrl} />
                        <Link href={`/admin/titles/${s.media.id}#servers`} className={`${btn('subtle')} h-8 px-2`}>Edit</Link>
                        <ActionButton
                          variant="subtle"
                          className="h-8 px-2 text-heart"
                          title="Remove"
                          confirm={`Remove “${s.server}” from ${s.media.title}?`}
                          action={deleteStream.bind(null, s.id)}
                          success="Removed."
                        >
                          <Trash2 className="h-4 w-4" />
                        </ActionButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
