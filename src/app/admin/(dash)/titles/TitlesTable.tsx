'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { ExternalLink, Loader2, Lock, Pin, Server, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { bulkTitles, setFlag, type BulkAction } from '../../actions';
import { btn } from '../../_components/client';

export interface TitleRow {
  id: number;
  slug: string;
  title: string;
  type: 'MOVIE' | 'SERIES';
  year: number;
  posterUrl: string | null;
  status: string | null;
  featured: boolean;
  trending: boolean;
  locked: boolean;
  source: string;
  servers: number;
}

function FlagButton({ id, flag, on, label, Icon }: { id: number; flag: 'isFeatured' | 'isTrending' | 'locked'; on: boolean; label: string; Icon: typeof Pin }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      title={`${on ? 'Undo: ' : ''}${label}`}
      aria-label={label}
      aria-pressed={on}
      disabled={pending}
      onClick={() => start(() => setFlag(id, flag, !on))}
      className={`grid h-8 w-8 place-items-center rounded-lg transition ${on ? 'bg-accent/15 text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink'}`}
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
    </button>
  );
}

export function TitlesTable({ rows }: { rows: TitleRow[] }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [pending, start] = useTransition();
  const all = rows.length > 0 && selected.length === rows.length;

  const bulk = (action: BulkAction) => {
    if (action === 'delete' && !window.confirm(`Delete ${selected.length} titles, with their episodes and servers? This can’t be undone.`)) return;
    start(async () => {
      await bulkTitles(selected, action);
      toast.success(`Done for ${selected.length} titles.`);
      setSelected([]);
    });
  };

  if (rows.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line px-4 py-12 text-center text-sm text-muted">No titles match these filters.</p>;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-accent/5 px-4 py-2.5 text-sm">
          <span className="font-semibold">{selected.length} selected</span>
          {pending && <Loader2 className="h-4 w-4 animate-spin" />}
          <span className="mx-1 h-4 w-px bg-line" />
          <button className={btn('subtle')} onClick={() => bulk('feature')}>Pin to banner</button>
          <button className={btn('subtle')} onClick={() => bulk('unfeature')}>Unpin</button>
          <button className={btn('subtle')} onClick={() => bulk('trend')}>Mark trending</button>
          <button className={btn('subtle')} onClick={() => bulk('untrend')}>Unmark trending</button>
          <button className={btn('subtle')} onClick={() => bulk('lock')}>Lock</button>
          <button className={btn('subtle')} onClick={() => bulk('unlock')}>Unlock</button>
          <button className={btn('danger')} onClick={() => bulk('delete')}>Delete</button>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  aria-label="Select all on this page"
                  checked={all}
                  onChange={() => setSelected(all ? [] : rows.map((r) => r.id))}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </th>
              <th className="py-3 pr-4 font-medium">Title</th>
              <th className="py-3 pr-4 font-medium">Type</th>
              <th className="py-3 pr-4 font-medium">Source</th>
              <th className="py-3 pr-4 font-medium">Servers</th>
              <th className="py-3 pr-4 font-medium">Banner, trending, locked</th>
              <th className="py-3 pr-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id} className={selected.includes(r.id) ? 'bg-accent/5' : 'hover:bg-surface-2/60'}>
                <td className="px-4 py-2.5">
                  <input
                    type="checkbox"
                    aria-label={`Select ${r.title}`}
                    checked={selected.includes(r.id)}
                    onChange={() => setSelected((s) => (s.includes(r.id) ? s.filter((x) => x !== r.id) : [...s, r.id]))}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                </td>
                <td className="py-2.5 pr-4">
                  <Link href={`/admin/titles/${r.id}`} className="flex items-center gap-3 font-medium hover:text-accent">
                    <span className="relative h-12 w-8 shrink-0 overflow-hidden rounded bg-surface-2">
                      {r.posterUrl && <Image src={r.posterUrl} alt="" fill sizes="32px" unoptimized className="object-cover" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate">{r.title}</span>
                      <span className="text-xs font-normal text-muted">{r.year}{r.status ? `, ${r.status}` : ''}</span>
                    </span>
                  </Link>
                </td>
                <td className="py-2.5 pr-4 text-ink-soft">{r.type === 'SERIES' ? 'Series' : 'Movie'}</td>
                <td className="py-2.5 pr-4 text-ink-soft">{r.source}</td>
                <td className="py-2.5 pr-4">
                  <Link href={`/admin/titles/${r.id}#servers`} className={`inline-flex items-center gap-1.5 ${r.servers ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted'} hover:underline`}>
                    <Server className="h-3.5 w-3.5" /> {r.servers}
                  </Link>
                </td>
                <td className="py-2.5 pr-4">
                  <div className="flex gap-1">
                    <FlagButton id={r.id} flag="isFeatured" on={r.featured} label="Pin to home banner" Icon={Pin} />
                    <FlagButton id={r.id} flag="isTrending" on={r.trending} label="Mark as trending" Icon={TrendingUp} />
                    <FlagButton id={r.id} flag="locked" on={r.locked} label="Lock my edits from the sync" Icon={Lock} />
                  </div>
                </td>
                <td className="py-2.5 pr-4 text-right">
                  <a href={`/title/${r.slug}`} target="_blank" rel="noreferrer" title="View on site" className="inline-grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink">
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
