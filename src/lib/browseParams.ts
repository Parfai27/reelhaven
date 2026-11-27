import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs/server';

export const sorts = ['popular', 'new', 'rating', 'year', 'az'] as const;

/** Shared by the Browse page (server) and its filter bar (client). */
export const browseParsers = {
  type: parseAsStringLiteral(['MOVIE', 'SERIES'] as const),
  genre: parseAsString,
  language: parseAsString,
  decade: parseAsInteger,
  quality: parseAsStringLiteral(['4k'] as const),
  complete: parseAsBoolean,
  status: parseAsStringLiteral(['running', 'ended'] as const),
  kind: parseAsStringLiteral(['anime', 'cartoon'] as const),
  sort: parseAsStringLiteral(sorts).withDefault('popular'),
};
