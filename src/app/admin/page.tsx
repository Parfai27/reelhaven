import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { deleteTitle, isAdmin, signOut, toggleFlag } from './actions';
import { AddTitleForm, SignInForm } from './forms';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <main className="mx-auto max-w-sm px-5 py-24">
        <h1 className="font-display text-3xl font-bold">Admin</h1>
        <p className="mt-2 text-sm text-muted">Enter the ADMIN_SECRET from your .env file.</p>
        <SignInForm />
      </main>
    );
  }

  const titles = await prisma.media.findMany({
    orderBy: [{ sources: { _count: 'desc' } }, { popularity: 'desc' }],
    select: {
      id: true, slug: true, title: true, type: true, releaseYear: true, isFeatured: true, isTrending: true,
      _count: { select: { sources: true, episodes: true } },
    },
  });

  const pill = (on: boolean) =>
    `h-7 rounded-full px-3 text-xs font-semibold ${on ? 'bg-accent text-accent-ink' : 'border border-line text-muted hover:text-ink'}`;

  return (
    <main className="mx-auto max-w-5xl px-5 pt-8">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Admin</h1>
        <form action={signOut}>
          <button className="text-sm text-muted hover:text-ink">Sign out</button>
        </form>
      </div>

      <section className="mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold">Add a title or stream</h2>
        <p className="mt-1 text-sm text-muted">
          Only add films you have the rights to show. Adding a stream to an existing title (same name and year) attaches it to that title.
        </p>
        <div className="mt-5">
          <AddTitleForm />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-xl font-bold">Catalogue ({titles.length})</h2>
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {titles.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Link href={`/title/${t.slug}`} className="min-w-0 flex-1">
                <span className="block truncate font-medium">{t.title}</span>
                <span className="text-xs text-muted">
                  {t.releaseYear}, {t.type === 'SERIES' ? `${t._count.episodes} episodes` : 'Movie'}, {t._count.sources} {t._count.sources === 1 ? 'stream' : 'streams'}
                </span>
              </Link>
              <Link href={`/admin/streams/${t.id}`} className={pill(t._count.sources > 0)}>
                <span className="inline-flex h-full items-center">Streams</span>
              </Link>
              <form action={toggleFlag}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="flag" value="isFeatured" />
                <button className={pill(t.isFeatured)} aria-pressed={t.isFeatured}>Featured</button>
              </form>
              <form action={toggleFlag}>
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="flag" value="isTrending" />
                <button className={pill(t.isTrending)} aria-pressed={t.isTrending}>Trending</button>
              </form>
              <form action={deleteTitle}>
                <input type="hidden" name="id" value={t.id} />
                <button className="h-7 rounded-full px-3 text-xs font-semibold text-heart hover:bg-heart/10">Delete</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
