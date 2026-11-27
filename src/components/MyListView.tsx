'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Share2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '@/hooks/useLibrary';
import type { CardMedia } from '@/lib/types';
import { MediaCard, MediaCardSkeleton } from './MediaCard';
import { ContinueTile } from './ContinueWatchingRow';

export function MyListView({ sharedIds }: { sharedIds: number[] | null }) {
  const { list, clearList, continueWatching, removeProgress, clearProgress, shareUrl } = useLibrary();
  const ids = sharedIds ?? list;
  const key = ids.join(',');
  const [loaded, setLoaded] = useState<{ key: string; items: CardMedia[] } | null>(null);
  // Removing a title only needs a filter, not a refetch.
  const items: CardMedia[] | null = !key ? [] : loaded ? loaded.items.filter((m) => ids.includes(m.id)) : null;

  useEffect(() => {
    if (!key) return;
    const ctrl = new AbortController();
    fetch(`/api/media?ids=${key}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: { items: CardMedia[] }) => setLoaded({ key, items: d.items ?? [] }))
      .catch(() => {});
    return () => ctrl.abort();
  }, [key]);

  const share = async () => {
    const url = shareUrl();
    try {
      if (navigator.share) await navigator.share({ title: 'My Reelhaven list', url });
      else {
        await navigator.clipboard.writeText(url);
        toast('Link copied. Anyone with it can see your list.');
      }
    } catch {
      /* viewer closed the share sheet */
    }
  };

  const clear = () => {
    const before = [...list];
    clearList();
    toast('My List cleared', {
      action: {
        label: 'Undo',
        onClick: () => {
          localStorage.setItem('rh_my_list', JSON.stringify(before));
          window.dispatchEvent(new StorageEvent('storage', { key: 'rh_my_list' }));
        },
      },
    });
  };

  return (
    <main className="px-4 pt-6 sm:px-8 lg:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl" style={{ fontStretch: '85%' }}>
            {sharedIds ? 'A shared list' : 'My List'}
          </h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            {sharedIds
              ? 'Someone shared these titles with you. Tap the heart on any of them to save it to your own list.'
              : 'Saved in this browser, no account needed. Clearing your browser data also clears this list.'}
          </p>
        </div>

        {!sharedIds && list.length > 0 && (
          <div className="flex gap-2">
            <button onClick={share} className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink hover:brightness-110">
              <Share2 className="h-4 w-4" /> Share list
            </button>
            <button onClick={clear} className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink-soft hover:bg-surface-2">
              <Trash2 className="h-4 w-4" /> Clear
            </button>
          </div>
        )}
      </div>

      {items === null ? (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: Math.min(6, ids.length || 6) }).map((_, i) => <MediaCardSkeleton key={i} />)}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-line px-6 py-16 text-center">
          <p className="font-semibold">{sharedIds ? 'This shared list is empty' : 'Nothing saved yet'}</p>
          <p className="mt-1 text-sm text-muted">Tap the heart on any poster to keep it here for later.</p>
          <Link href="/browse" className="mt-5 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink">
            Browse titles
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((m) => <MediaCard key={m.id} media={m} />)}
        </div>
      )}

      {!sharedIds && continueWatching.length > 0 && (
        <section className="mt-16" aria-labelledby="cw">
          <div className="flex items-end justify-between">
            <h2 id="cw" className="font-display text-2xl font-bold tracking-tight">Continue watching</h2>
            <button onClick={clearProgress} className="text-sm text-muted hover:text-ink">Clear history</button>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {continueWatching.map((e) => <ContinueTile key={e.mediaId} entry={e} onRemove={removeProgress} />)}
          </div>
        </section>
      )}
    </main>
  );
}
