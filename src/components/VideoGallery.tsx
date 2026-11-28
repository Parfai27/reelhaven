'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, X } from 'lucide-react';
import type { TitleVideo } from '@/lib/enrich';

/** Plays one YouTube video in a full-page overlay (portalled so headers can't clip it). */
export function VideoModal({ video, onClose }: { video: { youtubeId: string; title: string } | null; onClose: () => void }) {
  useEffect(() => {
    if (!video) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [video, onClose]);

  if (!video) return null;
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={video.title} className="fixed inset-0 z-[80] grid place-items-center bg-black/85 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-4 text-white">
          <p className="truncate font-semibold">{video.title}</p>
          <button onClick={onClose} autoFocus className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20">
            <X className="h-4 w-4" /> Close
          </button>
        </div>
        <div className="aspect-video overflow-hidden rounded-xl bg-black shadow-2xl">
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?autoplay=1&rel=0`}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      </div>
    </div>,
    document.body
  );
}

export function VideoThumb({ v, label, onPlay }: { v: TitleVideo; label?: string; onPlay: () => void }) {
  return (
    <button type="button" onClick={onPlay} className="group block w-full text-left">
      <span className="relative block aspect-video overflow-hidden rounded-lg bg-surface-2 ring-1 ring-line transition group-hover:ring-accent/70">
        {/* eslint-disable-next-line @next/next/no-img-element -- YouTube thumbnail */}
        <img src={v.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
        <span className="absolute inset-0 grid place-items-center bg-black/10 transition group-hover:bg-black/30">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-white/90 text-black shadow-lg transition group-hover:scale-110">
            <Play className="h-5 w-5 translate-x-px fill-current" />
          </span>
        </span>
        <span className="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold text-white">{v.category}</span>
      </span>
      <span className="mt-2 line-clamp-2 block text-sm font-medium text-ink group-hover:text-accent">{label ?? v.title}</span>
    </button>
  );
}

/** Official trailers, teasers and clips for one title. */
export function VideoGallery({ videos }: { videos: TitleVideo[] }) {
  const [playing, setPlaying] = useState<TitleVideo | null>(null);
  if (videos.length === 0) return null;
  return (
    <section aria-labelledby="videos">
      <h2 id="videos" className="font-display text-2xl font-bold tracking-tight">Trailers and videos</h2>
      <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2">
        {videos.map((v) => (
          <VideoThumb key={v.youtubeId} v={v} onPlay={() => setPlaying(v)} />
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">Official videos via KinoCheck.</p>
      <VideoModal video={playing} onClose={() => setPlaying(null)} />
    </section>
  );
}
