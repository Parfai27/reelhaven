import { ExternalLink } from 'lucide-react';
import type { FreeSource } from '@/lib/enrich';

/** Buttons to watch a title free (with ads) on legal services, from Watchmode. */
export function WatchFree({ sources, compact = false }: { sources: unknown; compact?: boolean }) {
  const list = (Array.isArray(sources) ? sources : []) as FreeSource[];
  if (list.length === 0) return null;
  return (
    <div className={compact ? 'flex flex-wrap gap-2' : 'space-y-2'}>
      <div className="flex flex-wrap gap-2">
        {list.map((s) => (
          <a
            key={s.name}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 transition hover:bg-emerald-500"
          >
            Watch free on {s.name}
            <ExternalLink className="h-4 w-4" />
          </a>
        ))}
      </div>
      <p className={compact ? 'basis-full text-xs text-muted' : 'text-xs text-muted'}>
        {!compact && 'Free with ads, legally, on their site. '}Availability from{' '}
        <a href="https://www.watchmode.com" target="_blank" rel="noopener noreferrer" className="underline hover:text-ink">
          Watchmode
        </a>
        .
      </p>
    </div>
  );
}
