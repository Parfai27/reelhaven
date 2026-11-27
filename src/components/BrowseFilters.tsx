'use client';

import { useQueryStates } from 'nuqs';
import { useTransition } from 'react';
import { X } from 'lucide-react';
import { browseParsers, sorts } from '@/lib/browseParams';

interface Props {
  genres: string[];
  languages: string[];
  decades: number[];
  count: number;
}

const selectCls =
  'h-9 rounded-full border border-line bg-surface px-3 pr-8 text-sm text-ink outline-none transition hover:border-muted focus-visible:border-accent';

export function BrowseFilters({ genres, languages, decades, count }: Props) {
  const [pending, startTransition] = useTransition();
  const [f, setF] = useQueryStates(browseParsers, { shallow: false, startTransition });

  const active = [f.type, f.genre, f.language, f.decade, f.quality, f.complete, f.status, f.kind].some(Boolean);

  const chip = (on: boolean) =>
    `h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-medium transition ${
      on ? 'bg-ink text-bg' : 'border border-line bg-surface text-ink-soft hover:text-ink'
    }`;

  return (
    <div className="space-y-4" aria-busy={pending}>
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <button className={chip(!f.type)} onClick={() => setF({ type: null, complete: null, status: null, kind: null })}>
          Everything
        </button>
        <button className={chip(f.type === 'MOVIE')} onClick={() => setF({ type: 'MOVIE', complete: null, status: null, kind: null })}>
          Movies
        </button>
        <button className={chip(f.type === 'SERIES')} onClick={() => setF({ type: 'SERIES', kind: null })}>
          Series
        </button>
        {f.type === 'SERIES' && (
          <>
            <button className={chip(f.status === 'running')} onClick={() => setF({ status: f.status === 'running' ? null : 'running' })}>
              Still airing
            </button>
            <button className={chip(f.status === 'ended')} onClick={() => setF({ status: f.status === 'ended' ? null : 'ended' })}>
              Ended
            </button>
          </>
        )}
        <button className={chip(f.kind === 'anime')} onClick={() => setF({ kind: f.kind === 'anime' ? null : 'anime' })}>
          Anime
        </button>
        <button className={chip(f.kind === 'cartoon')} onClick={() => setF({ kind: f.kind === 'cartoon' ? null : 'cartoon' })}>
          Cartoons
        </button>
        <button className={chip(f.quality === '4k')} onClick={() => setF({ quality: f.quality ? null : '4k' })}>
          4K
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="f-genre">Genre</label>
        <select id="f-genre" className={selectCls} value={f.genre ?? ''} onChange={(e) => setF({ genre: e.target.value || null })}>
          <option value="">Any genre</option>
          {genres.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>

        <label className="sr-only" htmlFor="f-decade">Decade</label>
        <select id="f-decade" className={selectCls} value={f.decade ?? ''} onChange={(e) => setF({ decade: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Any year</option>
          {decades.map((d) => <option key={d} value={d}>{d}s</option>)}
        </select>

        <label className="sr-only" htmlFor="f-lang">Language</label>
        <select id="f-lang" className={selectCls} value={f.language ?? ''} onChange={(e) => setF({ language: e.target.value || null })}>
          <option value="">Any language</option>
          {languages.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>

        <div className="ml-auto flex items-center gap-3">
          <span className="text-sm text-muted" aria-live="polite">
            {pending ? 'Updating…' : `${count}${count >= 96 ? '+' : ''} ${count === 1 ? 'title' : 'titles'}`}
          </span>
          <label className="sr-only" htmlFor="f-sort">Sort by</label>
          <select id="f-sort" className={selectCls} value={f.sort} onChange={(e) => setF({ sort: e.target.value as (typeof sorts)[number] })}>
            <option value="popular">Most popular</option>
            <option value="new">Recently added</option>
            <option value="rating">Highest rated</option>
            <option value="year">Newest release</option>
            <option value="az">A to Z</option>
          </select>
        </div>
      </div>

      {active && (
        <button
          onClick={() => setF({ type: null, genre: null, language: null, decade: null, quality: null, complete: null, status: null })}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
        >
          <X className="h-3.5 w-3.5" /> Clear filters
        </button>
      )}
    </div>
  );
}
