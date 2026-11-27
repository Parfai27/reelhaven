'use client';

import { useActionState, useState } from 'react';
import { createTitle, updateTitle } from '../../actions';
import { Field, FormMessage, SubmitButton, Toggle, inputCls } from '../../_components/client';

export interface TitleValues {
  id: number;
  title: string;
  type: 'MOVIE' | 'SERIES';
  releaseYear: number;
  runtime: number | null;
  tagline: string | null;
  overview: string | null;
  genres: string[];
  language: string;
  country: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  trailerKey: string | null;
  credit: string | null;
  status: string | null;
  locked: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  fromTmdb: boolean;
}

export function TitleForm({ mode, values }: { mode: 'create' | 'edit'; values?: TitleValues }) {
  const [state, action] = useActionState(mode === 'create' ? createTitle : updateTitle, null);
  const [poster, setPoster] = useState(values?.posterUrl ?? '');
  const [backdrop, setBackdrop] = useState(values?.backdropUrl ?? '');
  const v = values;

  return (
    <form action={action} className="space-y-5">
      {v && <input type="hidden" name="id" value={v.id} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2">
          <input name="title" required defaultValue={v?.title} className={inputCls} />
        </Field>
        <Field label="Type">
          <select name="type" defaultValue={v?.type ?? 'MOVIE'} className={inputCls} disabled={mode === 'edit'}>
            <option value="MOVIE">Movie</option>
            <option value="SERIES">Series</option>
          </select>
          {mode === 'edit' && <input type="hidden" name="type" value={v?.type} />}
        </Field>
        <Field label="Release year">
          <input name="releaseYear" type="number" required defaultValue={v?.releaseYear ?? new Date().getFullYear()} className={inputCls} />
        </Field>
        <Field label="Runtime (minutes)" hint="For series: a typical episode">
          <input name="runtime" type="number" min={0} defaultValue={v?.runtime ?? ''} className={inputCls} />
        </Field>
        <Field label="Status" hint="e.g. Released, Returning Series, Ended">
          <input name="status" defaultValue={v?.status ?? ''} className={inputCls} />
        </Field>
        <Field label="Tagline" className="sm:col-span-2">
          <input name="tagline" defaultValue={v?.tagline ?? ''} className={inputCls} />
        </Field>
        <Field label="Story" className="sm:col-span-2">
          <textarea name="overview" rows={4} defaultValue={v?.overview ?? ''} className={`${inputCls} h-auto py-2`} />
        </Field>
        <Field label="Genres" hint="Separate with commas, e.g. Animation, Comedy">
          <input name="genres" defaultValue={v?.genres.join(', ')} className={inputCls} />
        </Field>
        <Field label="Trailer" hint="YouTube link or video id">
          <input name="trailerKey" defaultValue={v?.trailerKey ?? ''} className={inputCls} />
        </Field>
        <Field label="Language">
          <input name="language" required defaultValue={v?.language ?? 'English'} className={inputCls} />
        </Field>
        <Field label="Country">
          <input name="country" required defaultValue={v?.country ?? ''} className={inputCls} />
        </Field>
        <Field label="Credit line" hint="Shown under the story, e.g. © Studio, licensed CC BY" className="sm:col-span-2">
          <input name="credit" defaultValue={v?.credit ?? ''} className={inputCls} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div className="space-y-4">
          <Field label="Poster image URL" hint="Portrait image, 2:3">
            <input name="posterUrl" type="url" value={poster} onChange={(e) => setPoster(e.target.value)} className={inputCls} />
          </Field>
          <Field label="Backdrop image URL" hint="Wide image, 16:9">
            <input name="backdropUrl" type="url" value={backdrop} onChange={(e) => setBackdrop(e.target.value)} className={inputCls} />
          </Field>
        </div>
        <div className="flex gap-3">
          <div className="h-36 w-24 overflow-hidden rounded-lg border border-line bg-surface-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- live preview of any URL */}
            {poster && <img src={poster} alt="Poster preview" className="h-full w-full object-cover" />}
          </div>
          <div className="hidden h-36 w-64 overflow-hidden rounded-lg border border-line bg-surface-2 sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element -- live preview of any URL */}
            {backdrop && <img src={backdrop} alt="Backdrop preview" className="h-full w-full object-cover" />}
          </div>
        </div>
      </div>

      {mode === 'edit' && v && (
        <div className="grid gap-3 sm:grid-cols-3">
          <Toggle name="isFeatured" label="Pin to home banner" hint="Shown first in the home slideshow" defaultChecked={v.isFeatured} />
          <Toggle name="isTrending" label="Trending" hint="Appears in trending rows" defaultChecked={v.isTrending} />
          <Toggle
            name="locked"
            label="Lock my edits"
            hint={v.fromTmdb ? 'The daily sync won’t change the text or images' : 'Manual titles stay as you set them'}
            defaultChecked={v.locked}
          />
        </div>
      )}

      <FormMessage state={state} />
      <div className="flex items-center gap-3">
        <SubmitButton>{mode === 'create' ? 'Create title' : 'Save changes'}</SubmitButton>
        {mode === 'edit' && v?.fromTmdb && !v.locked && (
          <span className="text-xs text-muted">Tip: tick “Lock my edits” so the next sync doesn’t undo your changes.</span>
        )}
      </div>
    </form>
  );
}
