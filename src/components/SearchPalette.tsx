'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Command } from 'cmdk';
import { Search } from 'lucide-react';
import type { CardMedia } from '@/lib/types';
import { PosterArt } from './PosterArt';

export function SearchPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CardMedia[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      fetch(`/api/media?${q ? `q=${encodeURIComponent(q)}&` : ''}limit=8`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d: { items: CardMedia[] }) => setResults(d.items ?? []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 150);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, open]);

  const go = (href: string) => {
    setOpen(false);
    setQuery('');
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm text-muted transition hover:text-ink xl:w-60"
        aria-label="Search titles"
      >
        <Search className="h-4 w-4" />
        <span className="hidden xl:inline">Search titles</span>
        <kbd className="ml-auto hidden rounded border border-line px-1.5 text-[11px] xl:inline">Ctrl K</kbd>
      </button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Search titles"
        shouldFilter={false}
        overlayClassName="fixed inset-0 z-[60] bg-black/50 backdrop-blur-sm"
        contentClassName="fixed left-1/2 top-[12vh] z-[61] w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-line bg-surface text-ink shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-5 w-5 text-muted" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            placeholder="Find a movie or series"
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-muted focus-visible:outline-none"
          />
          <kbd className="rounded border border-line px-1.5 text-[11px] text-muted">Esc</kbd>
        </div>

        <Command.List className="max-h-[60vh] overflow-y-auto p-2">
          {!loading && (
            <Command.Empty className="px-4 py-10 text-center text-sm text-muted">
              Nothing matches “{query}”. Try a shorter title.
            </Command.Empty>
          )}

          {results.length > 0 && (
            <Command.Group heading={query ? 'Titles' : 'Popular right now'} className="text-xs text-muted [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-2">
              {results.map((m) => (
                <Command.Item
                  key={m.id}
                  value={String(m.id)}
                  onSelect={() => go(`/title/${m.slug}`)}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm text-ink data-[selected=true]:bg-surface-2"
                >
                  <span className="relative h-14 w-10 shrink-0 overflow-hidden rounded">
                    <PosterArt slug={m.slug} title={m.title} src={m.posterUrl} variant="backdrop" sizes="40px" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{m.title}</span>
                    <span className="block text-xs text-muted">
                      {m.releaseYear}, {m.type === 'SERIES' ? 'Series' : 'Movie'}
                    </span>
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {query.trim() && (
            <Command.Item
              value="__all"
              onSelect={() => go(`/search?q=${encodeURIComponent(query.trim())}`)}
              className="mt-1 cursor-pointer rounded-lg px-3 py-2.5 text-sm text-accent data-[selected=true]:bg-surface-2"
            >
              See all results for “{query.trim()}”
            </Command.Item>
          )}
        </Command.List>
      </Command.Dialog>
    </>
  );
}
