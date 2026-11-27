'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  Upload,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLibrary, type WatchProgress } from '@/hooks/useLibrary';

type MediaInfo = Omit<WatchProgress, 'timestamp' | 'duration' | 'percentage' | 'updatedAt'>;

interface Props {
  streamUrl: string;
  subtitlesUrl?: string | null;
  info: MediaInfo;
  poster?: string;
  /** Start here instead of the saved position, e.g. after switching servers. */
  startAt?: number;
  onEnded?: () => void;
  /** Called once the stream has loaded and can play. */
  onStarted?: () => void;
  /** Called when this stream can't play. Return true if another server will be tried. */
  onFatal?: (position: number) => boolean;
  /** Reports the current position so a server switch can continue from it. */
  onPosition?: (seconds: number) => void;
  /** Other files of this server in different qualities (for MP4 servers without adaptive levels). */
  sourceOptions?: { id: number; label: string }[];
  activeSourceId?: number;
  onPickSource?: (id: number) => void;
}

const LOAD_TIMEOUT_MS = 15000;
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const CUE_SIZES = [
  { key: 'small', label: 'Small', css: '0.8em' },
  { key: 'medium', label: 'Medium', css: '1em' },
  { key: 'large', label: 'Large', css: '1.35em' },
  { key: 'xl', label: 'Extra large', css: '1.75em' },
] as const;
const PREFS_KEY = 'rh_player';

type Prefs = { volume: number; muted: boolean; rate: number; cueSize: (typeof CUE_SIZES)[number]['key'] };
const DEFAULT_PREFS: Prefs = { volume: 1, muted: false, rate: 1, cueSize: 'medium' };

function readPrefs(): Prefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') };
  } catch {
    return DEFAULT_PREFS;
  }
}

function isHls(url: string) {
  try {
    return new URL(url).pathname.toLowerCase().endsWith('.m3u8');
  } catch {
    return url.toLowerCase().includes('.m3u8');
  }
}

/** Names a level the usual way, by width, so widescreen films don't show odd heights like 1744p. */
function qualityName(width: number, height: number) {
  const w = width || Math.round((height * 16) / 9);
  if (w >= 3200) return '4K';
  if (w >= 2200) return '1440p';
  if (w >= 1700) return '1080p';
  if (w >= 1100) return '720p';
  if (w >= 750) return '480p';
  if (w >= 560) return '360p';
  return '240p';
}

function clock(s: number) {
  if (!isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

/** SubRip (.srt) to WebVTT, which browsers understand. */
function srtToVtt(text: string) {
  const body = text
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return body.trimStart().startsWith('WEBVTT') ? body : `WEBVTT\n\n${body}`;
}

type SubOption = { key: string; label: string; kind: 'hls' | 'native'; index: number };
type Panel = 'main' | 'quality' | 'speed' | 'subtitles' | 'size';

export function HlsPlayer({
  streamUrl,
  subtitlesUrl,
  info,
  poster,
  startAt,
  onEnded,
  onStarted,
  onFatal,
  onPosition,
  sourceOptions = [],
  activeSourceId,
  onPickSource,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastSaved = useRef(0);
  const hideTimer = useRef<number | undefined>(undefined);
  const { progress, saveProgress } = useLibrary();

  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [fullscreen, setFullscreen] = useState(false);
  const [showUi, setShowUi] = useState(true);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [levels, setLevels] = useState<{ index: number; height: number; label: string; bitrate: number }[]>([]);
  const [level, setLevel] = useState(-1);
  const [autoHeight, setAutoHeight] = useState<string | null>(null);
  const [subs, setSubs] = useState<SubOption[]>([]);
  const [activeSub, setActiveSub] = useState<string>('off');
  const [userTracks, setUserTracks] = useState<{ label: string; src: string }[]>([]);
  const [flash, setFlash] = useState<string | null>(null);

  // Resume only when the saved entry is for this same episode.
  const saved = progress[info.mediaId];
  const resumeAt =
    startAt ??
    (saved && saved.season === info.season && saved.episode === info.episode && saved.percentage < 97 ? saved.timestamp : 0);
  const resumeRef = useRef(resumeAt);
  const fatalRef = useRef(onFatal);
  const startedRef = useRef(onStarted);
  useEffect(() => {
    resumeRef.current = resumeAt;
    fatalRef.current = onFatal;
    startedRef.current = onStarted;
  }, [resumeAt, onFatal, onStarted]);

  // Saved volume, speed and subtitle size; browser-only features are checked after hydration.
  const [pipSupported, setPipSupported] = useState(false);
  useEffect(() => {
    queueMicrotask(() => {
      setPrefs(readPrefs());
      setPipSupported(document.pictureInPictureEnabled === true);
    });
  }, []);
  const updatePrefs = (p: Partial<Prefs>) =>
    setPrefs((cur) => {
      const next = { ...cur, ...p };
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      return next;
    });
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = prefs.volume;
    v.muted = prefs.muted;
    v.playbackRate = prefs.rate;
  }, [prefs]);

  const say = (msg: string) => {
    setFlash(msg);
    window.setTimeout(() => setFlash((f) => (f === msg ? null : f)), 900);
  };

  /* ---------- loading the stream ---------- */
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let hls: Hls | null = null;
    let failed = false;
    let started = false;

    const fail = () => {
      if (failed) return;
      failed = true;
      const moved = fatalRef.current?.(Math.floor(video.currentTime || resumeRef.current)) ?? false;
      if (!moved) setError('This stream can’t be played right now. Try another server or come back later.');
    };
    const timer = window.setTimeout(() => {
      if (!started) fail();
    }, LOAD_TIMEOUT_MS);
    const onReady = () => {
      started = true;
      window.clearTimeout(timer);
      startedRef.current?.();
      if (resumeRef.current > 0) video.currentTime = resumeRef.current;
      video.play().catch(() => setPlaying(false));
    };

    if (isHls(streamUrl) && Hls.isSupported()) {
      const player = new Hls({ enableWorker: true, capLevelToPlayerSize: true, renderTextTracksNatively: true });
      hls = player;
      hlsRef.current = player;
      player.on(Hls.Events.MEDIA_ATTACHED, () => player.loadSource(streamUrl));
      player.on(Hls.Events.MANIFEST_PARSED, (_e, data) => {
        const lv = data.levels
          .map((l, index) => ({ index, height: l.height, label: qualityName(l.width, l.height), bitrate: l.bitrate }))
          .filter((l) => l.height > 0)
          .sort((a, b) => b.bitrate - a.bitrate);
        // One entry per label (keep the highest bitrate).
        setLevels(lv.filter((l, i) => lv.findIndex((x) => x.label === l.label) === i));
        onReady();
      });
      player.on(Hls.Events.LEVEL_SWITCHED, (_e, d) => {
        const l = player.levels[d.level];
        setAutoHeight(l ? qualityName(l.width, l.height) : null);
      });
      player.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, (_e, d) => {
        setSubs((cur) => [
          ...d.subtitleTracks.map((t, i) => ({ key: `hls-${i}`, label: t.name || t.lang || `Track ${i + 1}`, kind: 'hls' as const, index: i })),
          ...cur.filter((s) => s.kind === 'native'),
        ]);
        player.subtitleTrack = -1;
      });
      player.on(Hls.Events.ERROR, (_e, data) => {
        if (process.env.NODE_ENV === 'development') console.warn('[hls]', data.type, data.details);
        if (data.fatal) fail();
      });
      player.attachMedia(video);
    } else {
      // Plain MP4/WebM, or HLS on Safari which plays it natively.
      video.addEventListener('loadedmetadata', onReady, { once: true });
      video.addEventListener('error', fail, { once: true });
      video.src = streamUrl;
    }

    return () => {
      window.clearTimeout(timer);
      video.removeEventListener('loadedmetadata', onReady);
      video.removeEventListener('error', fail);
      hls?.destroy();
      hlsRef.current = null;
      video.removeAttribute('src');
      video.load();
    };
  }, [streamUrl]);

  /* ---------- native text tracks (server subtitles + files the viewer adds) ---------- */
  const syncNativeTracks = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    const list: SubOption[] = [];
    for (let i = 0; i < v.textTracks.length; i++) {
      const t = v.textTracks[i];
      if (t.kind !== 'subtitles' && t.kind !== 'captions') continue;
      // Tracks hls.js creates are handled through its own API.
      if (hlsRef.current && hlsRef.current.subtitleTracks.some((s) => (s.name || s.lang) === t.label)) continue;
      list.push({ key: `native-${t.label}-${i}`, label: t.label || `Subtitles ${i + 1}`, kind: 'native', index: i });
    }
    setSubs((cur) => [...cur.filter((s) => s.kind === 'hls'), ...list]);
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.textTracks.addEventListener('addtrack', syncNativeTracks);
    queueMicrotask(syncNativeTracks);
    return () => v.textTracks.removeEventListener('addtrack', syncNativeTracks);
  }, [syncNativeTracks, userTracks]);

  const chooseSub = (opt: SubOption | null) => {
    const v = videoRef.current;
    const hls = hlsRef.current;
    if (!v) return;
    for (let i = 0; i < v.textTracks.length; i++) v.textTracks[i].mode = 'disabled';
    if (hls) {
      hls.subtitleTrack = -1;
      hls.subtitleDisplay = false;
    }
    if (opt?.kind === 'hls' && hls) {
      hls.subtitleTrack = opt.index;
      hls.subtitleDisplay = true;
    } else if (opt?.kind === 'native') {
      const t = v.textTracks[opt.index];
      if (t) t.mode = 'showing';
    }
    setActiveSub(opt?.key ?? 'off');
  };

  const addSubtitleFile = async (file: File) => {
    if (file.size > 2_000_000) return say('That file is too large');
    const text = await file.text();
    const vtt = file.name.toLowerCase().endsWith('.vtt') ? text : srtToVtt(text);
    const src = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
    const label = file.name.replace(/\.(srt|vtt)$/i, '');
    setUserTracks((t) => [...t, { label, src }]);
    // Turn it on once the browser has registered the new <track>.
    window.setTimeout(() => {
      const v = videoRef.current;
      if (!v) return;
      for (let i = v.textTracks.length - 1; i >= 0; i--) {
        if (v.textTracks[i].label === label) {
          chooseSub({ key: `native-${label}-${i}`, label, kind: 'native', index: i });
          break;
        }
      }
      syncNativeTracks();
    }, 300);
    setPanel(null);
    say(`Subtitles added: ${label}`);
  };

  useEffect(() => () => userTracks.forEach((t) => URL.revokeObjectURL(t.src)), [userTracks]);

  /* ---------- playback controls ---------- */
  const toggle = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  }, []);
  const seekBy = useCallback((s: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min((v.duration || 0) - 0.5, v.currentTime + s));
    say(s > 0 ? `+${s}s` : `${s}s`);
  }, []);
  const toggleFullscreen = useCallback(() => {
    const el = wrapRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else el.requestFullscreen?.().catch(() => {});
  }, []);
  const setRate = (r: number) => {
    updatePrefs({ rate: r });
    say(r === 1 ? 'Normal speed' : `${r}×`);
  };
  const setVolume = (vol: number) => updatePrefs({ volume: Math.max(0, Math.min(1, vol)), muted: vol <= 0 });
  const pickLevel = (i: number) => {
    const hls = hlsRef.current;
    if (!hls) return;
    hls.currentLevel = i;
    setLevel(i);
    setPanel(null);
  };

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Hide the controls while playing; show them on any movement.
  const poke = useCallback(() => {
    setShowUi(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (!videoRef.current?.paused) setShowUi(false);
    }, 2800);
  }, []);
  useEffect(() => () => window.clearTimeout(hideTimer.current), []);
  const uiVisible = showUi || !playing || panel !== null;

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT' && (e.target as HTMLInputElement).type !== 'range') return;
    const k = e.key.toLowerCase();
    const handled = true;
    if (k === ' ' || k === 'k') toggle();
    else if (k === 'arrowleft' || k === 'j') seekBy(k === 'j' ? -10 : -5);
    else if (k === 'arrowright' || k === 'l') seekBy(k === 'l' ? 10 : 5);
    else if (k === 'arrowup') setVolume(prefs.volume + 0.1);
    else if (k === 'arrowdown') setVolume(prefs.volume - 0.1);
    else if (k === 'm') updatePrefs({ muted: !prefs.muted });
    else if (k === 'f') toggleFullscreen();
    else if (k === 'c') {
      const on = subs.find((s) => s.key === activeSub);
      chooseSub(on ? null : subs[0] ?? null);
      say(on ? 'Subtitles off' : subs[0] ? `Subtitles: ${subs[0].label}` : 'No subtitles');
    } else if (e.key === '>' || e.key === '<') {
      const i = SPEEDS.indexOf(prefs.rate);
      setRate(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + (e.key === '>' ? 1 : -1)))] ?? 1);
    } else if (k === 'escape' && panel) setPanel(null);
    else return;
    if (handled) e.preventDefault();
    poke();
  };

  const onTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setTime(v.currentTime);
    if (v.buffered.length) setBuffered(v.buffered.end(v.buffered.length - 1));
    if (!v.duration || !isFinite(v.duration)) return;
    onPosition?.(Math.floor(v.currentTime));
    const now = Date.now();
    if (now - lastSaved.current < 5000) return;
    lastSaved.current = now;
    saveProgress({
      ...info,
      timestamp: Math.floor(v.currentTime),
      duration: Math.floor(v.duration),
      percentage: Math.min(100, Math.round((v.currentTime / v.duration) * 100)),
      updatedAt: now,
    });
  };

  const cueSize = CUE_SIZES.find((c) => c.key === prefs.cueSize) ?? CUE_SIZES[1];
  const VolumeIcon = prefs.muted || prefs.volume === 0 ? VolumeX : prefs.volume < 0.5 ? Volume1 : Volume2;
  const qualityLabel =
    levels.length > 1
      ? level === -1
        ? `Auto${autoHeight ? ` (${autoHeight})` : ''}`
        : levels.find((l) => l.index === level)?.label ?? 'Auto'
      : sourceOptions.find((s) => s.id === activeSourceId)?.label ?? 'Auto';
  const subLabel = subs.find((s) => s.key === activeSub)?.label ?? 'Off';
  const pct = duration ? (time / duration) * 100 : 0;
  const bufPct = duration ? (buffered / duration) * 100 : 0;

  const row = 'flex w-full items-center justify-between gap-6 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10';
  const iconBtn = 'grid h-9 w-9 shrink-0 place-items-center rounded-full text-white transition hover:bg-white/15 sm:h-10 sm:w-10';

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      onKeyDown={onKey}
      onMouseMove={poke}
      onMouseLeave={() => playing && setShowUi(false)}
      onTouchStart={poke}
      aria-label={`${info.title} video player`}
      className={`group/player relative aspect-video w-full select-none overflow-hidden bg-black outline-none ${
        fullscreen ? '' : 'rounded-2xl'
      } ${uiVisible ? '' : 'cursor-none'}`}
      style={{ ['--cue-size' as string]: cueSize.css }}
    >
      <video
        ref={videoRef}
        playsInline
        poster={poster}
        // Only needed for subtitle files on another domain; some hosts refuse CORS video requests.
        crossOrigin={subtitlesUrl ? 'anonymous' : undefined}
        onTimeUpdate={onTimeUpdate}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onPlay={() => {
          setPlaying(true);
          poke();
        }}
        onPause={() => setPlaying(false)}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onEnded={() => {
          setPlaying(false);
          onEnded?.();
        }}
        onClick={() => {
          if (panel) return setPanel(null);
          toggle();
        }}
        onDoubleClick={toggleFullscreen}
        className="player-video h-full w-full"
      >
        {subtitlesUrl && <track kind="subtitles" src={subtitlesUrl} srcLang="en" label="English" />}
        {userTracks.map((t) => (
          <track key={t.src} kind="subtitles" src={t.src} label={t.label} />
        ))}
      </video>

      {/* Centre: loading spinner, big play button, short messages */}
      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        {waiting && !error && <Loader2 className="h-12 w-12 animate-spin text-white/90" aria-label="Loading" />}
        {!waiting && !playing && !error && (
          <button
            type="button"
            onClick={toggle}
            aria-label="Play"
            className="pointer-events-auto grid h-16 w-16 place-items-center rounded-full bg-white/90 text-black shadow-xl transition hover:scale-105"
          >
            <Play className="h-7 w-7 translate-x-0.5 fill-current" />
          </button>
        )}
        {flash && (
          <span className="absolute top-6 rounded-full bg-black/70 px-3 py-1 text-sm font-semibold text-white">{flash}</span>
        )}
      </div>

      {error && (
        <div className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center text-sm text-white">{error}</div>
      )}

      {/* Bottom controls */}
      <div
        className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pb-2 pt-12 transition-opacity duration-300 sm:px-4 ${
          uiVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="relative h-4">
          <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/25">
            <div className="absolute inset-y-0 left-0 rounded-full bg-white/35" style={{ width: `${bufPct}%` }} />
            <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: `${pct}%` }} />
          </div>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={time}
            onChange={(e) => {
              const v = videoRef.current;
              if (v) v.currentTime = Number(e.target.value);
              setTime(Number(e.target.value));
            }}
            aria-label="Seek"
            aria-valuetext={`${clock(time)} of ${clock(duration)}`}
            className="player-range absolute inset-0 w-full"
          />
        </div>

        <div className="mt-1 flex items-center gap-0.5 text-white sm:gap-1">
          <button type="button" onClick={toggle} aria-label={playing ? 'Pause (k)' : 'Play (k)'} className={iconBtn}>
            {playing ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current" />}
          </button>
          <button type="button" onClick={() => seekBy(-10)} aria-label="Back 10 seconds (j)" className={`${iconBtn} hidden sm:grid`}>
            <RotateCcw className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => seekBy(10)} aria-label="Forward 10 seconds (l)" className={`${iconBtn} hidden sm:grid`}>
            <RotateCw className="h-5 w-5" />
          </button>

          <div className="group/vol flex items-center">
            <button
              type="button"
              onClick={() => updatePrefs({ muted: !prefs.muted })}
              aria-label={prefs.muted ? 'Unmute (m)' : 'Mute (m)'}
              className={iconBtn}
            >
              <VolumeIcon className="h-5 w-5" />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.muted ? 0 : prefs.volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
              className="player-range player-volume hidden w-0 opacity-0 transition-all group-hover/vol:w-20 group-hover/vol:opacity-100 focus-visible:w-20 focus-visible:opacity-100 sm:block"
              style={{ ['--fill' as string]: `${(prefs.muted ? 0 : prefs.volume) * 100}%` }}
            />
          </div>

          <span className="ml-1 whitespace-nowrap text-xs tabular-nums text-white/90 sm:ml-2 sm:text-sm">
            {clock(time)} / {clock(duration)}
          </span>

          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => (subs.length ? chooseSub(activeSub === 'off' ? subs[0] : null) : setPanel('subtitles'))}
              aria-label="Subtitles (c)"
              aria-pressed={activeSub !== 'off'}
              className={`${iconBtn} ${activeSub !== 'off' ? 'text-accent' : ''}`}
            >
              <Captions className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setPanel(panel ? null : 'main')}
              aria-label="Settings"
              aria-expanded={panel !== null}
              className={`${iconBtn} ${panel ? 'rotate-45' : ''}`}
            >
              <Settings className="h-5 w-5 transition-transform" />
            </button>
            {pipSupported && (
              <button
                type="button"
                onClick={() => {
                  const v = videoRef.current;
                  if (!v) return;
                  if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
                  else v.requestPictureInPicture?.().catch(() => {});
                }}
                aria-label="Picture in picture"
                className={`${iconBtn} hidden sm:grid`}
              >
                <PictureInPicture2 className="h-5 w-5" />
              </button>
            )}
            <button type="button" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit full screen (f)' : 'Full screen (f)'} className={iconBtn}>
              {fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Settings menu */}
      {panel && (
        <div
          role="menu"
          className="absolute bottom-16 right-3 z-10 max-h-[70%] w-64 overflow-y-auto rounded-xl bg-neutral-900/95 p-1.5 text-white shadow-2xl backdrop-blur sm:right-4"
          onKeyDown={(e) => e.key === 'Escape' && setPanel(null)}
        >
          {panel === 'main' && (
            <>
              <button type="button" className={row} onClick={() => setPanel('quality')}>
                <span>Quality</span>
                <span className="flex items-center gap-1 text-white/70">{qualityLabel}<ChevronRight className="h-4 w-4" /></span>
              </button>
              <button type="button" className={row} onClick={() => setPanel('speed')}>
                <span>Speed</span>
                <span className="flex items-center gap-1 text-white/70">{prefs.rate === 1 ? 'Normal' : `${prefs.rate}×`}<ChevronRight className="h-4 w-4" /></span>
              </button>
              <button type="button" className={row} onClick={() => setPanel('subtitles')}>
                <span>Subtitles</span>
                <span className="flex max-w-[8rem] items-center gap-1 truncate text-white/70">{subLabel}<ChevronRight className="h-4 w-4 shrink-0" /></span>
              </button>
              <button type="button" className={row} onClick={() => setPanel('size')}>
                <span>Subtitle size</span>
                <span className="flex items-center gap-1 text-white/70">{cueSize.label}<ChevronRight className="h-4 w-4" /></span>
              </button>
            </>
          )}

          {panel !== 'main' && (
            <button type="button" className={`${row} mb-1 border-b border-white/10 font-semibold`} onClick={() => setPanel('main')}>
              <span className="flex items-center gap-1">
                <ChevronLeft className="h-4 w-4" />
                {panel === 'quality' ? 'Quality' : panel === 'speed' ? 'Speed' : panel === 'subtitles' ? 'Subtitles' : 'Subtitle size'}
              </span>
            </button>
          )}

          {panel === 'quality' &&
            (levels.length > 1 ? (
              <>
                <MenuItem on={level === -1} onClick={() => pickLevel(-1)}>
                  Auto{autoHeight ? ` (${autoHeight})` : ''}
                </MenuItem>
                {levels.map((l) => (
                  <MenuItem key={l.index} on={level === l.index} onClick={() => pickLevel(l.index)}>
                    {l.label}
                  </MenuItem>
                ))}
              </>
            ) : sourceOptions.length > 1 ? (
              sourceOptions.map((s) => (
                <MenuItem
                  key={s.id}
                  on={s.id === activeSourceId}
                  onClick={() => {
                    onPickSource?.(s.id);
                    setPanel(null);
                  }}
                >
                  {s.label}
                </MenuItem>
              ))
            ) : (
              <p className="px-3 py-2 text-sm text-white/70">This server has one quality. Try another server for a different one.</p>
            ))}

          {panel === 'speed' &&
            SPEEDS.map((r) => (
              <MenuItem key={r} on={prefs.rate === r} onClick={() => setRate(r)}>
                {r === 1 ? 'Normal' : `${r}×`}
              </MenuItem>
            ))}

          {panel === 'subtitles' && (
            <>
              <MenuItem on={activeSub === 'off'} onClick={() => chooseSub(null)}>
                Off
              </MenuItem>
              {subs.map((s) => (
                <MenuItem key={s.key} on={activeSub === s.key} onClick={() => chooseSub(s)}>
                  {s.label}
                </MenuItem>
              ))}
              <button type="button" className={`${row} mt-1 border-t border-white/10 text-accent`} onClick={() => fileRef.current?.click()}>
                <span className="flex items-center gap-2">
                  <Upload className="h-4 w-4" /> Add subtitle file (.srt, .vtt)
                </span>
              </button>
            </>
          )}

          {panel === 'size' &&
            CUE_SIZES.map((c) => (
              <MenuItem key={c.key} on={prefs.cueSize === c.key} onClick={() => updatePrefs({ cueSize: c.key })}>
                {c.label}
              </MenuItem>
            ))}
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept=".srt,.vtt,text/vtt,application/x-subrip"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) addSubtitleFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function MenuItem({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={on}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-white/10"
    >
      <Check className={`h-4 w-4 ${on ? 'opacity-100' : 'opacity-0'}`} />
      {children}
    </button>
  );
}
