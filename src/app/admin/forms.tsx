'use client';

import { useActionState, useState } from 'react';
import { addStream, addTitle, signIn } from './actions';

const input =
  'h-10 w-full rounded-lg border border-line bg-bg px-3 text-sm text-ink outline-none focus:border-accent';

export function SignInForm() {
  const [error, action, pending] = useActionState(signIn, null);
  return (
    <form action={action} className="mt-6 space-y-3">
      <label className="block text-sm font-medium" htmlFor="secret">Admin key</label>
      <input id="secret" name="secret" type="password" autoComplete="current-password" required className={input} />
      {error && <p className="text-sm text-heart" role="alert">{error}</p>}
      <button disabled={pending} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-60">
        {pending ? 'Checking…' : 'Sign in'}
      </button>
    </form>
  );
}

function Field({ label, name, hint, ...rest }: { label: string; name: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm">
      <span className="font-medium text-ink">{label}</span>
      <input name={name} className={`${input} mt-1`} {...rest} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function AddTitleForm() {
  const [message, action, pending] = useActionState(addTitle, null);
  const [type, setType] = useState<'MOVIE' | 'SERIES'>('MOVIE');

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Title" name="title" required />
      <label className="block text-sm">
        <span className="font-medium">Type</span>
        <select name="type" value={type} onChange={(e) => setType(e.target.value as 'MOVIE' | 'SERIES')} className={`${input} mt-1`}>
          <option value="MOVIE">Movie</option>
          <option value="SERIES">Series</option>
        </select>
      </label>
      <Field label="Release year" name="releaseYear" type="number" required defaultValue={new Date().getFullYear()} />
      <Field label="Runtime (minutes)" name="runtime" type="number" />
      <Field label="Genres" name="genres" hint="Comma separated, e.g. Animation, Comedy" required />
      <Field label="Tagline" name="tagline" />
      <Field label="Language" name="language" defaultValue="English" required />
      <Field label="Country" name="country" defaultValue="Netherlands" required />
      <label className="block text-sm sm:col-span-2">
        <span className="font-medium">Overview</span>
        <textarea name="overview" rows={3} className={`${input} mt-1 h-auto py-2`} />
      </label>
      <Field label="Poster image URL" name="posterUrl" type="url" />
      <Field label="Backdrop image URL" name="backdropUrl" type="url" />
      <Field label="Stream URL" name="streamUrl" type="url" hint="An .m3u8 (HLS) or .mp4 link you have the rights to show" />
      <label className="block text-sm">
        <span className="font-medium">Stream quality</span>
        <select name="quality" className={`${input} mt-1`} defaultValue="FHD_1080P">
          <option value="UHD_4K">4K</option>
          <option value="FHD_1080P">1080p</option>
          <option value="HD_720P">720p</option>
          <option value="SD_480P">480p</option>
        </select>
      </label>
      <Field label="Licence" name="license" defaultValue="CC BY 4.0" required hint="Public domain, CC BY 4.0, or the name of your licence deal" />
      {type === 'SERIES' && (
        <>
          <Field label="Season" name="season" type="number" min={1} />
          <Field label="Episode" name="episode" type="number" min={1} />
          <Field label="Episode title" name="episodeTitle" />
        </>
      )}
      <div className="flex items-center gap-4 sm:col-span-2">
        <button disabled={pending} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-60">
          {pending ? 'Saving…' : 'Save title'}
        </button>
        {message && <p className="text-sm text-ink-soft" role="status">{message}</p>}
      </div>
    </form>
  );
}

export function AddStreamForm({ mediaId, isSeries, nextPriority }: { mediaId: number; isSeries: boolean; nextPriority: number }) {
  const [message, action, pending] = useActionState(addStream, null);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="mediaId" value={mediaId} />
      <Field label="Server name" name="server" required defaultValue={nextPriority === 0 ? 'Main' : `Backup ${nextPriority}`} hint="Shown to viewers in the server switcher" />
      <Field label="Order" name="priority" type="number" min={0} max={99} defaultValue={nextPriority} hint="0 plays first" />
      <div className="sm:col-span-2">
        <Field
          label="Stream URL"
          name="streamUrl"
          type="url"
          required
          placeholder="https://cdn.example.com/films/title/master.m3u8"
          hint="A direct .m3u8, .mp4 or .webm file, or an official YouTube upload (youtube.com/watch?v=… or youtu.be/…)"
        />
      </div>
      <label className="block text-sm">
        <span className="font-medium">Quality</span>
        <select name="quality" className={`${input} mt-1`} defaultValue="FHD_1080P">
          <option value="UHD_4K">4K</option>
          <option value="FHD_1080P">1080p</option>
          <option value="HD_720P">720p</option>
          <option value="SD_480P">480p</option>
        </select>
      </label>
      <Field label="Subtitles URL (.vtt)" name="subtitlesUrl" type="url" />
      <Field label="Licence" name="license" required defaultValue="CC BY 4.0" hint="Public domain, CC BY 4.0, or your licence agreement" />
      {isSeries && (
        <div className="grid grid-cols-2 gap-4">
          <Field label="Season" name="season" type="number" min={1} required />
          <Field label="Episode" name="episode" type="number" min={1} required />
        </div>
      )}
      <label className="flex items-start gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="rights" required className="mt-1" />
        <span>I own this file or have a licence to stream it here, or it’s an official upload by the rights holder.</span>
      </label>
      <div className="flex items-center gap-4 sm:col-span-2">
        <button disabled={pending} className="h-10 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink disabled:opacity-60">
          {pending ? 'Adding…' : 'Add server'}
        </button>
        {message && <p className="text-sm text-ink-soft" role="status">{message}</p>}
      </div>
    </form>
  );
}