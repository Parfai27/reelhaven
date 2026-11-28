import { Star } from 'lucide-react';
import type { Ratings as RatingsData } from '@/lib/enrich';

const compact = new Intl.NumberFormat('en', { notation: 'compact' });

/** IMDb, Rotten Tomatoes and Metacritic scores; falls back to the TMDB score. */
export function Ratings({ ratings, tmdbScore, size = 'md' }: { ratings: unknown; tmdbScore?: number; size?: 'sm' | 'md' }) {
  const r = (ratings ?? {}) as RatingsData;
  const pad = size === 'sm' ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-1 text-xs';
  const items: React.ReactNode[] = [];

  if (r.imdb) {
    items.push(
      <span key="imdb" title={`IMDb ${r.imdb.score}/10 from ${r.imdb.votes.toLocaleString()} votes`} className={`inline-flex items-center gap-1.5 rounded-md bg-[#f5c518] font-bold text-black ${pad}`}>
        IMDb <span className="font-extrabold">{r.imdb.score.toFixed(1)}</span>
        {size === 'md' && r.imdb.votes > 0 && <span className="font-medium opacity-70">{compact.format(r.imdb.votes)}</span>}
      </span>
    );
  }
  if (r.rottenTomatoes != null) {
    const fresh = r.rottenTomatoes >= 60;
    items.push(
      <span key="rt" title={`Rotten Tomatoes: ${r.rottenTomatoes}% of critics recommend it`} className={`inline-flex items-center gap-1 rounded-md font-bold text-white ${fresh ? 'bg-[#fa320a]' : 'bg-[#0b8a3e]'} ${pad}`}>
        <span aria-hidden>{fresh ? '🍅' : '🟢'}</span> {r.rottenTomatoes}%
      </span>
    );
  }
  if (r.metacritic != null) {
    const tone = r.metacritic >= 61 ? 'bg-[#00ce7a] text-black' : r.metacritic >= 40 ? 'bg-[#ffbd3f] text-black' : 'bg-[#ff6874] text-black';
    items.push(
      <span key="mc" title={`Metacritic: ${r.metacritic}/100`} className={`inline-flex items-center gap-1 rounded-md font-bold ${tone} ${pad}`}>
        Metacritic {r.metacritic}
      </span>
    );
  }
  if (items.length === 0 && tmdbScore && tmdbScore > 0) {
    items.push(
      <span key="tmdb" className="inline-flex items-center gap-1 text-sm font-semibold text-star">
        <Star className="h-4 w-4 fill-current" /> {tmdbScore.toFixed(1)}
      </span>
    );
  }
  if (items.length === 0) return null;
  return <div className="flex flex-wrap items-center gap-2">{items}</div>;
}
