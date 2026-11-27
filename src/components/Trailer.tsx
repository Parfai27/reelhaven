'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Film, X } from 'lucide-react';

/**
 * Loads YouTube only after the viewer asks for the trailer.
 * The player is portalled to <body>: inside an animated or overflow-hidden header,
 * a fixed overlay gets clipped and you'd only hear the sound.
 */
export function Trailer({
  youtubeKey,
  title,
  className,
}: {
  youtubeKey: string;
  title: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          'inline-flex h-11 items-center gap-2 rounded-full border border-line bg-surface/80 px-5 text-sm font-semibold text-ink backdrop-blur transition hover:bg-surface-2'
        }
      >
        <Film className="h-4 w-4" />
        Trailer
      </button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${title} trailer`}
            className="fixed inset-0 z-[80] grid place-items-center bg-black/85 p-4 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
            <div className="w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
              <div className="mb-3 flex items-center justify-between gap-4 text-white">
                <p className="truncate font-semibold">{title}</p>
                <button
                  onClick={() => setOpen(false)}
                  autoFocus
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20"
                >
                  <X className="h-4 w-4" /> Close
                </button>
              </div>
              <div className="aspect-video overflow-hidden rounded-xl bg-black shadow-2xl">
                <iframe
                  className="h-full w-full"
                  src={`https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&rel=0`}
                  title={`${title} trailer`}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
