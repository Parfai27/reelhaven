'use client';

import { useEffect, useRef } from 'react';
import { useLibrary, type WatchProgress } from '@/hooks/useLibrary';
import { youTubeId } from '@/lib/youtube';

type MediaInfo = Omit<WatchProgress, 'timestamp' | 'duration' | 'percentage' | 'updatedAt'>;

/* Minimal typing for the YouTube IFrame API. */
interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
}
interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, number | string>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    }
  ) => YTPlayer;
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT!);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

interface Props {
  url: string;
  info: MediaInfo;
  startAt?: number;
  onStarted?: () => void;
  onEnded?: () => void;
  onFatal?: (position: number) => boolean;
  onPosition?: (seconds: number) => void;
}

/** Plays an official YouTube upload, keeps Continue watching up to date and reports failures. */
export function YouTubePlayer({ url, info, startAt, onStarted, onEnded, onFatal, onPosition }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const { progress, saveProgress } = useLibrary();
  const saved = progress[info.mediaId];
  const resumeAt =
    startAt ??
    (saved && saved.season === info.season && saved.episode === info.episode && saved.percentage < 97 ? saved.timestamp : 0);

  // Keep the latest callbacks without re-creating the player.
  const cb = useRef({ onStarted, onEnded, onFatal, onPosition, saveProgress, info, resumeAt });
  useEffect(() => {
    cb.current = { onStarted, onEnded, onFatal, onPosition, saveProgress, info, resumeAt };
  });

  const id = youTubeId(url);

  useEffect(() => {
    const el = host.current;
    if (!el || !id) return;
    let player: YTPlayer | null = null;
    let tick: number | undefined;
    let cancelled = false;
    const mount = document.createElement('div');
    el.appendChild(mount);

    const save = () => {
      if (!player) return;
      const t = player.getCurrentTime();
      const d = player.getDuration();
      if (!d) return;
      cb.current.onPosition?.(Math.floor(t));
      cb.current.saveProgress({
        ...cb.current.info,
        timestamp: Math.floor(t),
        duration: Math.floor(d),
        percentage: Math.min(100, Math.round((t / d) * 100)),
        updatedAt: Date.now(),
      });
    };

    loadApi().then((YT) => {
      if (cancelled) return;
      player = new YT.Player(mount, {
        videoId: id,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(cb.current.resumeAt || 0) },
        events: {
          onStateChange: (e) => {
            if (e.data === 1) {
              cb.current.onStarted?.();
              window.clearInterval(tick);
              tick = window.setInterval(save, 5000);
            } else if (e.data === 0) {
              save();
              window.clearInterval(tick);
              cb.current.onEnded?.();
            } else if (e.data === 2) {
              save();
            }
          },
          // 2 bad id, 5 HTML5 error, 100 removed/private, 101/150 owner disallows embedding.
          onError: () => {
            cb.current.onFatal?.(Math.floor(player?.getCurrentTime() ?? 0));
          },
        },
      });
    });

    return () => {
      cancelled = true;
      window.clearInterval(tick);
      player?.destroy();
      mount.remove();
    };
  }, [id]);

  if (!id) {
    return <div className="grid aspect-video place-items-center bg-black text-sm text-white">This YouTube link isn’t valid.</div>;
  }
  return <div ref={host} className="aspect-video w-full overflow-hidden bg-black [&_iframe]:h-full [&_iframe]:w-full" />;
}
