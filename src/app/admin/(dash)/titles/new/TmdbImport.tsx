'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Check, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { importFromTmdb, searchTmdbAction } from '../../../actions';
import { btn, inputCls } from '../../../_components/client';

type Result = Awaited<ReturnType<typeof searchTmdbAction>>['results'][number];

export function TmdbImport() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  const [importing, setImporting] = useState<string | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(() => {
      startSearch(async () => {
        const r = await searchTmdbAction(term);
        setResults(r.results);
        setError(r.error ?? null);
      });
    }, 350);
    return () => clearTimeout(t);
  }, [q]);

  const doImport = async (r: Result) => {
    const key = `${r.type}-${r.tmdbId}`;
    setImporting(key);
    const res = await importFromTmdb(r.type, r.tmdbId);
    setImporting(null);
    if (res.error || !res.id) return toast.error(res.error ?? 'Import failed.');
    toast.success(`Imported ${r.title}.`);
    router.push(`/admin/titles/${res.id}?imported=1`);
  };

  return (
    <div>
      <label className="relative block">
        <span className="sr-only">Search TMDB</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Try “Dune”, “Shōgun” or “Frieren”"
          autoFocus
          className={`${inputCls} pl-9`}
        />
        {searching && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted" />}
      </label>

      {error && <p className="mt-3 rounded-xl bg-heart/10 px-3 py-2 text-sm text-heart">{error}</p>}

      <ul className="mt-4 divide-y divide-line">
        {q.trim().length >= 2 && !searching && results.length === 0 && !error && (
          <li className="py-6 text-center text-sm text-muted">No matches on TMDB.</li>
        )}
        {results.map((r) => {
          const key = `${r.type}-${r.tmdbId}`;
          return (
            <li key={key} className="flex items-center gap-3 py-3">
              <span className="relative h-16 w-11 shrink-0 overflow-hidden rounded-md bg-surface-2">
                {r.posterUrl && <Image src={r.posterUrl} alt="" fill sizes="44px" unoptimized className="object-cover" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{r.title}</span>
                <span className="block text-xs text-muted">
                  {r.type === 'SERIES' ? 'Series' : 'Movie'}{r.year ? `, ${r.year}` : ''}
                </span>
                <span className="line-clamp-1 text-xs text-muted">{r.overview}</span>
              </span>
              {r.inCatalog ? (
                <Link href={`/admin/titles/${r.inCatalog}`} className={`${btn('ghost')} shrink-0`}>
                  <Check className="h-4 w-4 text-emerald-500" /> Open
                </Link>
              ) : (
                <button type="button" onClick={() => doImport(r)} disabled={importing !== null} className={`${btn('primary')} shrink-0`}>
                  {importing === key && <Loader2 className="h-4 w-4 animate-spin" />}
                  Import
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
