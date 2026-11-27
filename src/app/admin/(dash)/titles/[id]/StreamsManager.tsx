'use client';

import { useActionState, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Trash2, X } from 'lucide-react';
import { addStream, deleteStream, moveStream, updateStream } from '../../../actions';
import { ActionButton, CheckAllButton, CheckOneButton, Field, FormMessage, StatusDot, SubmitButton, inputCls } from '../../../_components/client';

const QUALITY: Record<string, string> = { UHD_4K: '4K', FHD_1080P: '1080p', HD_720P: '720p', SD_480P: '480p' };

export interface StreamItem {
  id: number;
  server: string;
  priority: number;
  provider: string;
  quality: string;
  streamUrl: string;
  license: string;
  lastStatus: string | null;
  lastError: string | null;
  lastCheckedAt: string | null;
  episode: { s: number; e: number; title: string } | null;
}

const code = (s: number, e: number) => `S${String(s).padStart(2, '0')}E${String(e).padStart(2, '0')}`;

function EditRow({ s, onClose }: { s: StreamItem; onClose: () => void }) {
  const [state, action] = useActionState(updateStream, null);
  return (
    <form action={action} className="mt-3 grid gap-3 rounded-xl bg-surface-2 p-3 sm:grid-cols-[1fr_90px_1fr_auto]">
      <input type="hidden" name="id" value={s.id} />
      <Field label="Name"><input name="server" defaultValue={s.server} className={inputCls} /></Field>
      <Field label="Order"><input name="priority" type="number" min={0} max={99} defaultValue={s.priority} className={inputCls} /></Field>
      <Field label="Licence"><input name="license" defaultValue={s.license} className={inputCls} /></Field>
      <div className="flex items-end gap-2">
        <SubmitButton>Save</SubmitButton>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-surface"><X className="h-4 w-4" /></button>
      </div>
      <div className="sm:col-span-4"><FormMessage state={state} /></div>
    </form>
  );
}

export function StreamsManager({
  mediaId,
  isSeries,
  streams,
  episodes,
}: {
  mediaId: number;
  isSeries: boolean;
  streams: StreamItem[];
  episodes: { id: number; s: number; e: number; title: string }[];
}) {
  const [state, action] = useActionState(addStream, null);
  const [editing, setEditing] = useState<number | null>(null);
  const seasons = useMemo(() => [...new Set(episodes.map((e) => e.s))], [episodes]);
  const [season, setSeason] = useState(seasons.at(-1) ?? 1);

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Servers</h2>
          <p className="mt-0.5 text-sm text-muted">
            Viewers start on the lowest order and switch automatically if one fails. Only add files you own or license, or official uploads.
          </p>
        </div>
        {streams.length > 0 && <CheckAllButton mediaId={mediaId} />}
      </div>

      {streams.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          No servers yet, so there’s no Play button. Add one below.
        </p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {streams.map((s) => (
            <li key={s.id} className="px-3 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-surface-2 text-xs font-bold">{s.priority}</span>
                <span className="font-medium">{s.server}</span>
                {s.episode && <span className="text-xs text-muted">{code(s.episode.s, s.episode.e)}</span>}
                <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[11px] font-semibold text-accent">
                  {s.provider === 'youtube' ? 'YouTube' : QUALITY[s.quality]}
                </span>
                <StatusDot status={s.lastStatus} />
                <span className="ml-auto flex items-center gap-1">
                  <CheckOneButton id={s.id} provider={s.provider} url={s.streamUrl} />
                  <ActionButton variant="subtle" className="h-8 px-2" title="Play earlier" action={() => moveStream(s.id, -1)}><ArrowUp className="h-4 w-4" /></ActionButton>
                  <ActionButton variant="subtle" className="h-8 px-2" title="Play later" action={() => moveStream(s.id, 1)}><ArrowDown className="h-4 w-4" /></ActionButton>
                  <button type="button" title="Edit" onClick={() => setEditing(editing === s.id ? null : s.id)} className="grid h-8 w-8 place-items-center rounded-xl text-ink-soft hover:bg-surface-2"><Pencil className="h-4 w-4" /></button>
                  <ActionButton variant="subtle" className="h-8 px-2 text-heart" title="Remove" confirm={`Remove the server “${s.server}”?`} action={() => deleteStream(s.id)} success="Removed.">
                    <Trash2 className="h-4 w-4" />
                  </ActionButton>
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-muted" title={s.streamUrl}>{s.streamUrl}</p>
              <p className="text-xs text-muted">
                {s.license}
                {s.lastError && <span className="text-heart">: {s.lastError}</span>}
              </p>
              {editing === s.id && <EditRow s={s} onClose={() => setEditing(null)} />}
            </li>
          ))}
        </ul>
      )}

      <form action={action} className="mt-6 space-y-4 border-t border-line pt-5">
        <h3 className="font-semibold">Add a server</h3>
        <input type="hidden" name="mediaId" value={mediaId} />
        {isSeries && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Season">
              <select value={season} onChange={(e) => setSeason(Number(e.target.value))} className={inputCls}>
                {seasons.map((n) => <option key={n} value={n}>{n === 0 ? 'Specials' : `Season ${n}`}</option>)}
              </select>
            </Field>
            <Field label="Episode">
              <select name="episodeId" required className={inputCls}>
                {episodes.filter((e) => e.s === season).map((e) => (
                  <option key={e.id} value={e.id}>{e.e}. {e.title}</option>
                ))}
              </select>
            </Field>
            {episodes.length === 0 && <p className="text-sm text-heart sm:col-span-2">This series has no episodes saved yet. Refresh it from TMDB first.</p>}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-[1fr_100px_140px]">
          <Field label="Server name"><input name="server" required defaultValue={streams.length ? `Backup ${streams.length}` : 'Main'} className={inputCls} /></Field>
          <Field label="Order"><input name="priority" type="number" min={0} max={99} defaultValue={streams.length} className={inputCls} /></Field>
          <Field label="Quality">
            <select name="quality" defaultValue="FHD_1080P" className={inputCls}>
              <option value="UHD_4K">4K</option>
              <option value="FHD_1080P">1080p</option>
              <option value="HD_720P">720p</option>
              <option value="SD_480P">480p</option>
            </select>
          </Field>
        </div>
        <Field label="Link" hint="A direct https:// .m3u8, .mp4 or .webm file, or an official YouTube link">
          <input name="streamUrl" required placeholder="https://cdn.example.com/film/master.m3u8" className={inputCls} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Subtitles (.vtt link, optional)"><input name="subtitlesUrl" type="url" className={inputCls} /></Field>
          <Field label="Licence"><input name="license" required defaultValue="CC BY 4.0" className={inputCls} /></Field>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="rights" required className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
          <span>I own this video or have a licence to stream it here, or it’s an official upload by the rights holder.</span>
        </label>
        <FormMessage state={state} />
        <SubmitButton>Add server and check it</SubmitButton>
      </form>
    </section>
  );
}
