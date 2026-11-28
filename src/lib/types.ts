/** Plain, serialisable shapes passed from server pages to client components. */

export interface CardMedia {
  id: number;
  slug: string;
  title: string;
  type: 'MOVIE' | 'SERIES';
  releaseYear: number;
  rating: number;
  runtime: number | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  genres: string[];
  newEpisodes: number;
  isComplete: boolean;
  has4k: boolean;
  playable: boolean;
  status: string | null;
  /** IMDb score from OMDb, when known. */
  imdbScore: number | null;
  /** First free legal service (Watchmode), e.g. "Tubi". */
  freeOn: string | null;
}

/** One episode with its show, for the Latest and Schedule pages. */
export interface EpisodeCard {
  id: number;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  airDate: string | null;
  stillUrl: string | null;
  show: { id: number; slug: string; title: string; posterUrl: string | null; backdropUrl: string | null; status: string | null };
}
