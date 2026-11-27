import type { Metadata } from 'next';
import Link from 'next/link';
import { getShowsAZ } from '@/lib/queries';
import { statusLabel } from '@/lib/format';

export const metadata: Metadata = { title: 'All shows A to Z' };

function letterOf(title: string) {
  const c = title.normalize('NFKD').charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : '#';
}

export default async function ShowsPage() {
  const shows = await getShowsAZ();
  const groups = new Map<string, typeof shows>();
  for (const s of shows) {
    const l = letterOf(s.title);
    groups.set(l, [...(groups.get(l) ?? []), s]);
  }
  const letters = [...groups.keys()].sort((a, b) => (a === '#' ? -1 : b === '#' ? 1 : a.localeCompare(b)));

  return (
    <main className="px-4 pt-6 sm:px-8 lg:px-12">
      <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl" style={{ fontStretch: '85%' }}>
        All shows
      </h1>
      <p className="mt-2 text-sm text-muted">{shows.length} series, A to Z.</p>

      <nav aria-label="Jump to letter" className="sticky top-16 z-10 -mx-2 mt-6 flex flex-wrap gap-1 bg-bg/90 px-2 py-2 backdrop-blur">
        {letters.map((l) => (
          <a key={l} href={`#letter-${l}`} className="grid h-8 min-w-8 place-items-center rounded-md px-2 text-sm font-semibold text-ink-soft hover:bg-surface-2 hover:text-ink">
            {l}
          </a>
        ))}
      </nav>

      <div className="mt-6 space-y-10">
        {letters.map((l) => (
          <section key={l} id={`letter-${l}`} className="scroll-mt-32" aria-label={l}>
            <h2 className="font-display text-3xl font-extrabold text-muted">{l}</h2>
            <ul className="mt-3 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
              {groups.get(l)!.map((s) => {
                const status = statusLabel(s.status);
                return (
                  <li key={s.id} className="border-b border-line">
                    <Link href={`/title/${s.slug}`} className="flex items-baseline justify-between gap-3 py-2.5 hover:text-accent">
                      <span className="truncate font-medium">
                        {s.title} <span className="font-normal text-muted">({s.releaseYear})</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted">
                        {s.newEpisodes > 0 ? <span className="font-semibold text-accent">{s.newEpisodes} new</span> : status}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
