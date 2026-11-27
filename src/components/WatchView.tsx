'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, SkipForward } from 'lucide-react';
import { toast } from 'sonner';
import { HlsPlayer } from './HlsPlayer';
import { YouTubePlayer } from './YouTubePlayer';
import { QUALITY_LABEL, episodeCode } from '@/lib/format';

interface Source {
  id: number;
  server: string;
  priority: number;
  provider: string;
  quality: string;
  streamUrl: string;
  subtitlesUrl: string | null;
}

interface Props {
  media: {
    id: number;
    slug: string;
    title: string;
    releaseYear: number;
    posterUrl: string | null;
    backdropUrl: string | null;
  };
  episode: { season: number; episode: number; title: string } | null;
  next: { season: number; episode: number; title: string } | null;
  sources: Source[];
}

type Status = 'idle' | 'ok' | 'failed';

/** Sources arrive sorted by priority; group them into servers, best quality first within each. */
function groupServers(sources: Source[]) {
  const map = new Map<string, Source[]>();
  for (const s of sources) map.set(s.server, [...(map.get(s.server) ?? []), s]);
  return [...map.entries()].map(([name, list]) => ({ name, sources: list }));
}

function serverTag(list: Source[]) {
  if (list[0]?.provider === 'youtube') return 'YouTube';
  const best = list[0]?.quality;
  return best ? QUALITY_LABEL[best] : null;
}

function ServerBar({
  servers,
  active,
  status,
  onPick,
}: {
  servers: { name: string; sources: Source[] }[];
  active: number;
  status: Record<number, Status>;
  onPick: (i: number) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    queueMicrotask(measure);
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  // Keep the active server visible.
  useEffect(() => {
    const el = row.current;
    const btn = el?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (el && btn) el.scrollTo({ left: btn.offsetLeft - 48, behavior: 'smooth' });
  }, [active]);

  const nudge = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * 260, behavior: 'smooth' });

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5">
      <span className="hidden pl-2.5 pr-1 text-xs font-semibold uppercase tracking-wider text-muted sm:block">Server</span>
      <button
        type="button"
        aria-label="Scroll servers left"
        onClick={() => nudge(-1)}
        disabled={!edges.left}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-surface-2 disabled:opacity-30"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div ref={row} role="radiogroup" aria-label="Server" className="no-scrollbar flex flex-1 gap-2 overflow-x-auto scroll-smooth py-0.5">
        {servers.map((s, i) => {
          const st = status[i] ?? 'idle';
          const on = i === active;
          const tag = serverTag(s.sources);
          return (
            <button
              key={s.name}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(i)}
              title={st === 'failed' ? 'This server didn’t respond. Click to try it again.' : undefined}
              className={`flex h-10 shrink-0 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold transition ${
                on ? 'bg-bg text-ink ring-2 ring-ink' : 'text-ink-soft hover:bg-surface-2 hover:text-ink'
              }`}
            >
              <span
                aria-hidden
                className={`h-2 w-2 rounded-full ${
                  st === 'ok' ? 'bg-emerald-500' : st === 'failed' ? 'bg-heart' : 'bg-muted/50'
                }`}
              />
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-xs ${on ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-ink-soft'}`}
              >
                {i + 1}
              </span>
              <span className={st === 'failed' && !on ? 'line-through opacity-60' : ''}>{s.name}</span>
              {tag && (
                <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[11px] font-bold text-accent">
                  {tag}
                </span>
              )}
              <span className="sr-only">{st === 'ok' ? '(working)' : st === 'failed' ? '(not responding)' : ''}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-label="Scroll servers right"
        onClick={() => nudge(1)}
        disabled={!edges.right}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-surface-2 disabled:opacity-30"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

export function WatchView({ media, episode, next, sources }: Props) {
  const router = useRouter();
  const servers = useMemo(() => groupServers(sources), [sources]);
  const [serverIdx, setServerIdx] = useState(0);
  const [qualityId, setQualityId] = useState<number | null>(null);
  const [startAt, setStartAt] = useState<number | undefined>(undefined);
  const [status, setStatus] = useState<Record<number, Status>>({});
  const [ended, setEnded] = useState(false);
  const position = useRef(0);

  const server = servers[serverIdx];
  const source = server?.sources.find((s) => s.id === qualityId) ?? server?.sources[0];

  const nextHref = next ? `/watch/${media.slug}?s=${next.season}&e=${next.episode}` : null;

  const switchTo = (idx: number) => {
    const at = position.current;
    setStartAt(at > 0 ? at : undefined);
    setQualityId(null);
    setServerIdx(idx);
    setStatus((s) => ({ ...s, [idx]: s[idx] === 'failed' ? 'idle' : s[idx] }));
  };

  const onStarted = useCallback(() => setStatus((s) => ({ ...s, [serverIdx]: 'ok' })), [serverIdx]);

  // Automatic failover: try the next server that hasn't failed yet, from the same moment.
  const onFatal = useCallback(
    (at: number) => {
      const next = { ...status, [serverIdx]: 'failed' as Status };
      setStatus(next);
      const nextIdx = servers.findIndex((_, i) => next[i] !== 'failed');
      if (nextIdx === -1) return false;
      toast(`${servers[serverIdx].name} isn’t responding. Switched to ${servers[nextIdx].name}.`);
      setStartAt(at > 0 ? at : undefined);
      setQualityId(null);
      setServerIdx(nextIdx);
      return true;
    },
    [status, serverIdx, servers]
  );

  const info = {
    mediaId: media.id,
    slug: media.slug,
    title: media.title,
    posterUrl: media.posterUrl,
    backdropUrl: media.backdropUrl,
    releaseYear: media.releaseYear,
    season: episode?.season,
    episode: episode?.episode,
  };
  const handleEnded = () => {
    setEnded(true);
    if (nextHref) setTimeout(() => router.push(nextHref), 6000);
  };

  return (
    <section aria-label="Player" className="space-y-4">
      <div className="relative">
        {source ? (
          source.provider === 'youtube' ? (
            <div className="overflow-hidden rounded-2xl">
              <YouTubePlayer
                key={source.id}
                url={source.streamUrl}
                info={info}
                startAt={startAt}
                onStarted={onStarted}
                onPosition={(s) => (position.current = s)}
                onFatal={onFatal}
                onEnded={handleEnded}
              />
            </div>
          ) : (
            <HlsPlayer
              key={source.id}
              streamUrl={source.streamUrl}
              subtitlesUrl={source.subtitlesUrl}
              poster={media.backdropUrl ?? undefined}
              startAt={startAt}
              onStarted={onStarted}
              onPosition={(s) => (position.current = s)}
              onFatal={onFatal}
              info={info}
              onEnded={handleEnded}
              sourceOptions={server.sources.map((s) => ({ id: s.id, label: QUALITY_LABEL[s.quality] }))}
              activeSourceId={source.id}
              onPickSource={(id) => {
                setStartAt(position.current || undefined);
                setQualityId(id);
              }}
            />
          )
        ) : (
          <div className="grid aspect-video place-items-center rounded-2xl bg-surface-2 px-6 text-center text-muted">
            This title isn’t streaming on Reelhaven yet. Save it to My List and check back.
          </div>
        )}

        {ended && nextHref && next && (
          <div className="absolute bottom-20 right-4 max-w-xs rounded-xl border border-white/10 bg-black/85 p-4 text-white backdrop-blur">
            <p className="text-xs text-white/70">Up next in 6 seconds</p>
            <p className="mt-1 font-semibold">{next.title}</p>
            <Link href={nextHref} className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-black">
              <SkipForward className="h-4 w-4" /> Play now
            </Link>
          </div>
        )}
      </div>

      {servers.length > 0 && <ServerBar servers={servers} active={serverIdx} status={status} onPick={switchTo} />}

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
        <span>
          {source?.provider !== 'youtube' && source && (
            <span className="hidden md:inline">Shortcuts: space to play, ← → to skip, F for full screen, C for subtitles. </span>
          )}
          {source?.provider === 'youtube'
            ? 'Quality, speed and captions for YouTube servers are in YouTube’s own settings (the gear icon).'
            : source
              ? 'If playback stalls, pick another server.'
              : ''}
        </span>
        {nextHref && next && (
          <Link
            href={nextHref}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-line px-4 font-semibold text-ink hover:bg-surface-2"
          >
            <SkipForward className="h-4 w-4" />
            Next: {episodeCode(next.season, next.episode)}
          </Link>
        )}
      </div>
    </section>
  );
}