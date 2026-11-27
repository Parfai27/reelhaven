'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Info, Play } from 'lucide-react';
import { PosterArt } from './PosterArt';
import { SaveButton } from './SaveButton';
import { Trailer } from './Trailer';
import { runtimeLabel } from '@/lib/format';

export interface HeroSlide {
  id: number;
  slug: string;
  title: string;
  type: 'MOVIE' | 'SERIES';
  tagline: string | null;
  overview: string | null;
  releaseYear: number;
  runtime: number | null;
  genres: string[];
  backdropUrl: string | null;
  trailerKey: string | null;
  newEpisodes: number;
  credit: string | null;
  sources: { quality: string }[];
}

const INTERVAL_MS = 8000;

export function Hero({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const count = slides.length;

  const go = useCallback((i: number) => setIndex(((i % count) + count) % count), [count]);

  // Respect "reduce motion": no auto-advance, but arrows and dots still work.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    queueMicrotask(update);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Advance every 8 seconds; restarts whenever the slide changes, pauses on hover/focus or hidden tab.
  useEffect(() => {
    if (count < 2 || paused || reduced) return;
    const t = window.setTimeout(() => {
      if (!document.hidden) go(index + 1);
    }, INTERVAL_MS);
    return () => window.clearTimeout(t);
  }, [index, paused, reduced, count, go]);

  if (count === 0) return null;
  const media = slides[index];
  const playable = media.sources.length > 0;
  const meta = [
    media.type === 'SERIES' && media.newEpisodes > 0 ? 'New episodes' : null,
    media.releaseYear,
    media.type === 'SERIES' ? 'Series' : runtimeLabel(media.runtime),
    media.genres.slice(0, 2).join(' and '),
  ].filter(Boolean);
  const blurb = media.tagline || media.overview;

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label="Featured titles"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!sectionRef.current?.contains(e.relatedTarget as Node)) setPaused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1);
        if (e.key === 'ArrowLeft') go(index - 1);
      }}
      className="group/hero relative -mt-16 min-h-[68svh] overflow-hidden md:min-h-[86svh]"
    >
      {/* Backdrops cross-fade; all stay mounted so the next one is already loaded. */}
      <div className="absolute inset-0">
        {slides.map((s, i) => (
          <div
            key={s.id}
            aria-hidden={i !== index}
            className={`absolute inset-0 transition-opacity duration-1000 ease-out ${i === index ? 'opacity-100' : 'opacity-0'}`}
          >
            <PosterArt slug={s.slug} title={s.title} src={s.backdropUrl} variant="backdrop" priority={i === 0} sizes="100vw" />
          </div>
        ))}
        <div className="scrim-left absolute inset-0 hidden md:block" />
        <div className="scrim-bottom absolute inset-0" />
      </div>

      <div className="relative flex min-h-[68svh] flex-col justify-end px-4 pb-10 pt-28 sm:px-8 md:min-h-[86svh] md:pb-24 lg:px-12">
        <div key={media.id} className="hero-rise max-w-3xl" aria-live={paused ? 'polite' : 'off'}>
          <p className="text-over-art text-sm font-medium text-ink-soft">{meta.join(', ')}</p>

          {/* Size follows title length, so long names stay within two or three lines. */}
          <h1
            className={`mt-3 line-clamp-3 font-display font-extrabold leading-[0.92] tracking-[-0.03em] text-balance text-ink [text-shadow:0_2px_24px_rgb(var(--scrim)/0.45)] ${
              media.title.length <= 12
                ? 'text-[clamp(3rem,9vw,8rem)]'
                : media.title.length <= 24
                  ? 'text-[clamp(2.5rem,6.5vw,5.75rem)]'
                  : 'text-[clamp(2.1rem,4.8vw,4.25rem)]'
            }`}
            style={{ fontStretch: '85%' }}
          >
            <Link href={`/title/${media.slug}`} className="rounded-lg transition-opacity hover:opacity-80">
              {media.title}
            </Link>
          </h1>

          {blurb && <p className="text-over-art mt-5 line-clamp-3 max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">{blurb}</p>}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            {playable ? (
              <Link
                href={`/watch/${media.slug}`}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                Play
              </Link>
            ) : (
              <Link
                href={`/title/${media.slug}`}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-semibold text-accent-ink shadow-lg shadow-accent/25 transition hover:brightness-110"
              >
                <Info className="h-4 w-4" />
                Details
              </Link>
            )}
            {media.trailerKey && <Trailer youtubeKey={media.trailerKey} title={media.title} />}
            <SaveButton id={media.id} title={media.title} variant="button" />
          </div>

          {media.credit && <p className="mt-6 text-xs text-muted">{media.credit}</p>}
        </div>

        {count > 1 && (
          <div className="mt-10 flex items-center gap-3">
            <div className="flex items-center gap-1.5" role="group" aria-label="Choose a featured title">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show ${s.title}`}
                  aria-current={i === index}
                  className={`relative h-1.5 overflow-hidden rounded-full transition-all ${
                    i === index ? 'w-10 bg-ink/25' : 'w-4 bg-ink/25 hover:bg-ink/50'
                  }`}
                >
                  {i === index && (
                    <span
                      key={`${index}-${paused || reduced}`}
                      className="absolute inset-y-0 left-0 rounded-full bg-ink"
                      style={{
                        width: paused || reduced ? '100%' : undefined,
                        animation: paused || reduced ? undefined : `hero-progress ${INTERVAL_MS}ms linear forwards`,
                      }}
                    />
                  )}
                </button>
              ))}
            </div>
            <div className="ml-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => go(index - 1)}
                aria-label="Previous title"
                className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface/70 text-ink backdrop-blur transition hover:bg-surface-2"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => go(index + 1)}
                aria-label="Next title"
                className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface/70 text-ink backdrop-blur transition hover:bg-surface-2"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
