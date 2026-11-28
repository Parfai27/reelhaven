import { requireAdmin } from '@/lib/admin/auth';
import Link from 'next/link';
import { connection } from 'next/server';
import { prisma } from '@/lib/prisma';
import { Card, Empty, PageHeader, ago } from '../../_components/ui';
import { ActionButton } from '../../_components/client';
import { btn } from '../../_components/styles';
import { clearActivity } from '../../actions';

export const metadata = { title: 'Activity' };

const PAGE = 100;
const fmt = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  // Layouts and pages render in parallel, so each page checks the session itself.
  await requireAdmin();
  await connection();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = sp.q?.trim();
  const where = q ? { OR: [{ action: { contains: q, mode: 'insensitive' as const } }, { detail: { contains: q, mode: 'insensitive' as const } }] } : {};
  const [total, logs] = await Promise.all([
    prisma.adminLog.count({ where }),
    prisma.adminLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <PageHeader
        title="Activity"
        description="Everything done in the dashboard, including sign-ins and failed attempts. Times are in UTC."
        actions={
          <ActionButton action={clearActivity} confirm="Delete activity older than 30 days?" success="Older activity cleared.">
            Clear older than 30 days
          </ActionButton>
        }
      />
      <form action="/admin/activity" className="mb-4 flex gap-2">
        <input name="q" defaultValue={q} placeholder="Filter, e.g. “sign-in” or a title" aria-label="Filter activity" className="h-10 w-full max-w-sm rounded-xl border border-line bg-bg px-3 text-sm" />
        <button className={btn('ghost')}>Filter</button>
      </form>
      <Card>
        {logs.length === 0 ? (
          <Empty>No activity{q ? ' matches that filter' : ' yet'}.</Empty>
        ) : (
          <ol className="divide-y divide-line">
            {logs.map((l) => (
              <li key={l.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3 text-sm">
                <span className={`font-medium ${l.action.startsWith('Failed') ? 'text-heart' : ''}`}>{l.action}</span>
                {l.detail && <span className="min-w-0 flex-1 truncate text-ink-soft">{l.detail}</span>}
                <time className="ml-auto shrink-0 text-xs text-muted" dateTime={l.createdAt.toISOString()} title={fmt.format(l.createdAt)}>
                  {ago(l.createdAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </Card>
      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted">Page {page} of {pages}</span>
          <div className="flex gap-2">
            {page > 1 && <Link className={btn('ghost')} href={`/admin/activity?page=${page - 1}${q ? `&q=${encodeURIComponent(q)}` : ''}`}>Newer</Link>}
            {page < pages && <Link className={btn('ghost')} href={`/admin/activity?page=${page + 1}${q ? `&q=${encodeURIComponent(q)}` : ''}`}>Older</Link>}
          </div>
        </nav>
      )}
    </>
  );
}
