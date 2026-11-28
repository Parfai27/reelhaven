import { requireAdmin } from '@/lib/admin/auth';
import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Badge, Card, Empty, PageHeader, ago } from '../../_components/ui';
import { SyncNow } from './SyncNow';

export const metadata = { title: 'Catalogue sync' };
export const maxDuration = 300;

export default async function SyncPage() {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const runs = await prisma.syncRun.findMany({ orderBy: { startedAt: 'desc' }, take: 30 });
  const region = (process.env.WATCH_REGION ?? 'US').toUpperCase();

  return (
    <>
      <PageHeader
        title="Catalogue sync"
        description="Brings movies, series, anime and cartoons up to date from TMDB: new releases, trending titles, ratings, artwork, seasons and air dates."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Card title="Run it now" description="Takes about a minute. Locked titles keep your edits.">
          <SyncNow hasKey={Boolean(process.env.TMDB_API_KEY)} />
          <dl className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-muted">Schedule</dt><dd className="text-right">Every day at 05:00 UTC (Vercel Cron)</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">Region for lists</dt><dd>{region}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">What it pulls</dt><dd className="text-right">Trending, in cinemas, upcoming, on the air, popular anime and cartoons</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-muted">What it skips</dt><dd className="text-right">Talk, news, reality and soap TV</dd></div>
          </dl>
        </Card>

        <Card title="History" description="Runs from this dashboard, the daily schedule and the command line.">
          {runs.length === 0 ? (
            <Empty>No runs recorded yet.</Empty>
          ) : (
            <div className="-mx-5 overflow-x-auto sm:-mx-6">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-line text-left text-xs text-muted">
                  <tr>
                    <th className="px-5 py-3 font-medium sm:px-6">Started</th>
                    <th className="py-3 pr-4 font-medium">By</th>
                    <th className="py-3 pr-4 font-medium">Result</th>
                    <th className="py-3 pr-4 font-medium">Movies</th>
                    <th className="py-3 pr-4 font-medium">Series</th>
                    <th className="py-3 pr-4 font-medium">Episodes</th>
                    <th className="py-3 pr-6 font-medium">Took</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {runs.map((r) => (
                    <tr key={r.id} className="align-top">
                      <td className="px-5 py-3 sm:px-6">
                        {ago(r.startedAt)}
                        {r.message && (
                          <details className="mt-1 text-xs text-muted">
                            <summary className="cursor-pointer text-accent">Details</summary>
                            <pre className="mt-1 max-w-md whitespace-pre-wrap break-words">{r.message}</pre>
                          </details>
                        )}
                      </td>
                      <td className="py-3 pr-4 capitalize">{r.trigger}</td>
                      <td className="py-3 pr-4">
                        {!r.finishedAt ? <Badge tone="warn">Running</Badge> : r.ok ? <Badge tone="good">Success</Badge> : <Badge tone="bad">{r.failed ? `${r.failed} errors` : 'Failed'}</Badge>}
                      </td>
                      <td className="py-3 pr-4 tabular-nums">{r.movies}</td>
                      <td className="py-3 pr-4 tabular-nums">{r.series}{r.removed ? <span className="text-xs text-muted"> (−{r.removed})</span> : null}</td>
                      <td className="py-3 pr-4 tabular-nums">{r.episodes.toLocaleString()}</td>
                      <td className="py-3 pr-6 tabular-nums text-muted">
                        {r.finishedAt ? `${Math.round((r.finishedAt.getTime() - r.startedAt.getTime()) / 1000)}s` : '…'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
