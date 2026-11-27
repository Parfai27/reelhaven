import Image from 'next/image';
import { hues } from '@/lib/format';

interface Props {
  slug: string;
  title: string;
  year?: number;
  src: string | null;
  variant?: 'poster' | 'backdrop';
  priority?: boolean;
  sizes?: string;
  className?: string;
}

/**
 * A real poster when we have one; otherwise a generated one-sheet built from the title,
 * so titles without artwork still look intentional instead of broken.
 */
export function PosterArt({
  slug,
  title,
  year,
  src,
  variant = 'poster',
  priority,
  sizes = '(min-width: 1024px) 16vw, (min-width: 640px) 25vw, 45vw',
  className = '',
}: Props) {
  if (src) {
    return (
      <Image
        src={src}
        alt={title}
        fill
        priority={priority}
        sizes={sizes}
        // TMDB already serves resized copies from its CDN; re-optimising them only adds delay.
        unoptimized={src.startsWith('https://image.tmdb.org/')}
        className={`object-cover ${className}`}
      />
    );
  }

  const [a, b] = hues(slug);
  const isPoster = variant === 'poster';

  return (
    <div
      role="img"
      aria-label={title}
      className={`absolute inset-0 overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(120% 80% at 15% 0%, hsl(${a} 75% 58% / 0.95), transparent 60%),
          radial-gradient(90% 70% at 100% 100%, hsl(${b} 70% 45% / 0.9), transparent 65%),
          linear-gradient(160deg, hsl(${a} 45% 18%), hsl(${b} 50% 10%))`,
      }}
    >
      {/* projector grain */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.18] mix-blend-overlay" aria-hidden>
        <filter id={`g-${slug}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#g-${slug})`} />
      </svg>

      {isPoster && (
        <div className="@container absolute inset-x-0 bottom-0 p-3 sm:p-4">
          <p
            lang="en"
            className="font-display text-[clamp(0.95rem,14cqw,1.75rem)] font-extrabold leading-[0.95] tracking-[-0.015em] text-balance break-words hyphens-auto text-white drop-shadow-[0_2px_10px_rgb(0_0_0/0.35)]"
            style={{ fontStretch: '80%' }}
          >
            {title}
          </p>
          {year && <p className="mt-1.5 text-[11px] font-medium text-white/75">{year}</p>}
        </div>
      )}
    </div>
  );
}
