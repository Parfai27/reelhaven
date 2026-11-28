'use client';

import { useState, useTransition } from 'react';
import { Ban, BadgeCheck, Check, ExternalLink, Loader2, RotateCw, Search, ShieldAlert, X } from 'lucide-react';
import { toast } from 'sonner';
import { approveYouTube, blockChannel, dismissYouTube, findOnYouTube, type FinderResult } from '../actions';
import { btn } from './styles';

function length(sec: number) {
  const total = Math.round(sec / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}
const compact = new Intl.NumberFormat('en', { notation: 'compact' });

/**
 * Searches YouTube for full uploads of one title or episode, for the admin to approve.
 */
export function YouTubeFinder({
  mediaId,
  episodeId = null,
  autoOpenCached = false,
  onApproved,
}: {
  mediaId: number;
  episodeId?: number | null;
  autoOpenCached?: boolean;
  onApproved?: () => void;
}) {
  const [result, setResult] = useState<FinderResult | null>(null);
  const [searching, startSearch] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [approved, setApproved] = useState<string[]>([]);
  const [showWeak, setShowWeak] = useState(false);

  const run = (fresh: boolean) =>
    startSearch(async () => {
      const r = await findOnYouTube(mediaId, episodeId, fresh);
      setResult(r);
      setApproved(r.approvedIds);
      if (r.error) toast.error(r.error);
    });

  const approve = async (videoId: string, channel: string, channelId: string) => {
    setBusy(videoId);
    const r = await approveYouTube(mediaId, episodeId, videoId, channel, channelId);
    setBusy(null);
    if (r?.ok) {
      toast.success(r.message);
      setApproved((a) => [...a, videoId]);
      onApproved?.();
    } else toast.error(r?.message ?? 'Couldn’t add it.');
  };

  const block = async (channelId: string, channelTitle: string, videoId: string) => {
    setBusy(videoId);
    await blockChannel(channelId, channelTitle);
    setBusy(null);
    toast.success(`Blocked ${channelTitle}. Its uploads won’t be suggested again.`);
    setResult((r) => (r ? { ...r, candidates: r.candidates.filter((c) => c.channelId !== channelId) } : r));
  };

  const dismiss = async (videoId: string) => {
    setBusy(videoId);
    await dismissYouTube(mediaId, episodeId, videoId);
    setBusy(null);
    setResult((r) => (r ? { ...r, candidates: r.candidates.filter((c) => c.videoId !== videoId) } : r));
  };

  if (!result) {
    return (
      <button type="button" onClick={() => run(false)} disabled={searching} className={btn(autoOpenCached ? 'ghost' : 'primary')}>
        {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
        Find on YouTube
      </button>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        {result.query && <span>Searched: “{result.query}”</span>}
        {result.fromCache && result.cachedAt && <span>Saved results from {new Date(result.cachedAt).toLocaleDateString()} (no quota used)</span>}
        <span>
          Today’s quota: {result.quota.used.toLocaleString()} / {result.quota.limit.toLocaleString()} (one search ≈ 101)
        </span>
        <button type="button" onClick={() => run(true)} disabled={searching} className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">
          {searching ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCw className="h-3 w-3" />} Search again
        </button>
      </div>

      {result.error && <p className="rounded-xl bg-heart/10 px-3 py-2 text-sm text-heart">{result.error}</p>}

      {!result.error && result.candidates.filter((c) => showWeak || c.score >= 40).length === 0 && (
        <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-sm text-muted">
          No likely full-length uploads. Most studio films aren’t on YouTube for free; older, independent and international films are more likely.
        </p>
      )}

      <ul className="space-y-3">
        {result.candidates.filter((c) => showWeak || c.score >= 40).map((c) => {
          const isApproved = approved.includes(c.videoId);
          const trusted = Boolean(c.trusted);
          const strong = trusted && c.score >= 70;
          return (
            <li key={c.videoId} className="flex flex-col gap-3 rounded-xl border border-line p-3 sm:flex-row">
              <a href={`https://www.youtube.com/watch?v=${c.videoId}`} target="_blank" rel="noreferrer" className="relative block aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-surface-2 sm:w-48">
                {/* eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail */}
                {c.thumbnail && <img src={c.thumbnail} alt="" className="h-full w-full object-cover" />}
                <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 text-[11px] font-semibold text-white">{length(c.durationSec)}</span>
              </a>
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug">{c.title}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {trusted && <BadgeCheck className="mr-1 inline h-3.5 w-3.5 text-emerald-500" aria-label="Trusted channel" />}
                  <a href={`https://www.youtube.com/channel/${c.channelId}`} target="_blank" rel="noreferrer" className="font-semibold text-ink hover:underline">
                    {c.channelTitle} <ExternalLink className="inline h-3 w-3" />
                  </a>
                  {' · '}
                  {compact.format(c.views)} views · {new Date(c.publishedAt).getFullYear()}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${strong ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'}`}>
                    {strong ? 'Strong match' : c.score >= 70 ? 'Matches the film: verify the channel' : 'Check carefully'} · {c.score}
                  </span>
                  {c.reasons.map((r) => (
                    <span key={r} className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] text-ink-soft">{r}</span>
                  ))}
                  {c.warnings.map((w) => (
                    <span key={w} className="rounded-md bg-heart/10 px-1.5 py-0.5 text-[11px] text-heart">{w}</span>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 gap-2 sm:flex-col">
                {isApproved ? (
                  <span className={`${btn('ghost')} pointer-events-none text-emerald-600 dark:text-emerald-400`}>
                    <Check className="h-4 w-4" /> Added
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => {
                      if (window.confirm(`Is “${c.channelTitle}” the film’s studio, distributor or creator? Only approve official uploads.`)) approve(c.videoId, c.channelTitle, c.channelId);
                    }}
                    className={btn('primary')}
                  >
                    {busy === c.videoId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Approve
                  </button>
                )}
                {!isApproved && (
                  <button type="button" disabled={busy !== null} onClick={() => dismiss(c.videoId)} className={btn('subtle')}>
                    <X className="h-4 w-4" /> Dismiss
                  </button>
                )}
                {!isApproved && !trusted && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    title="Hide every upload from this channel, for all titles"
                    onClick={() => block(c.channelId, c.channelTitle, c.videoId)}
                    className={`${btn('subtle')} text-heart`}
                  >
                    <Ban className="h-4 w-4" /> Block channel
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {!showWeak && result.candidates.some((c) => c.score < 40) && (
        <button type="button" onClick={() => setShowWeak(true)} className="text-xs font-semibold text-accent hover:underline">
          Show {result.candidates.filter((c) => c.score < 40).length} weaker results (reviews, reactions, wrong length…)
        </button>
      )}

      {result.candidates.length > 0 && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-ink-soft">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          Open the channel before approving. Approve only uploads by the studio, distributor, broadcaster or the film’s creator.
          Re-uploads by fan or “full movies” channels are pirated, even if they rank highly. Dismiss those.
        </p>
      )}
    </div>
  );
}
