export const QUALITY_LABEL: Record<string, string> = {
  UHD_4K: '4K',
  FHD_1080P: '1080p',
  HD_720P: '720p',
  SD_480P: '480p',
};

export function runtimeLabel(minutes?: number | null) {
  if (!minutes) return null;
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function episodeCode(season?: number | null, episode?: number | null) {
  if (!season || !episode) return '';
  return `S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`;
}

export function slugify(title: string, year: number) {
  return `${title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')}-${year}`;
}

const DAY = 864e5;
const fmtDay = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const fmtShort = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function utcDayStart(d: Date) {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

/** "Today", "Yesterday", "Tomorrow" or "Wednesday 3 December". Air dates are calendar days in UTC. */
export function dayLabel(iso: string, now = new Date()) {
  const diff = Math.round((utcDayStart(new Date(iso)) - utcDayStart(now)) / DAY);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  return fmtDay.format(new Date(iso));
}

export function shortDate(d: Date | string | null | undefined) {
  return d ? fmtShort.format(new Date(d)) : null;
}

/** "in 3 days", "tomorrow", "today" for upcoming dates. */
export function countdown(d: Date | string, now = new Date()) {
  const diff = Math.round((utcDayStart(new Date(d)) - utcDayStart(now)) / DAY);
  if (diff <= 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff < 14) return `in ${diff} days`;
  return `on ${shortDate(d)}`;
}

/** Plain-language TMDB status. */
export function statusLabel(status?: string | null) {
  switch (status) {
    case 'Returning Series': return 'Still airing';
    case 'In Production': return 'In production';
    case 'Planned': return 'Announced';
    case 'Ended': return 'Ended';
    case 'Canceled': return 'Cancelled';
    case 'Released': return null;
    case 'Post Production': return 'Coming soon';
    default: return status ?? null;
  }
}

/** Stable pair of hues per title, used to paint generated poster art. */
export function hues(seed: string): [number, number] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const a = Math.abs(h) % 360;
  const b = (a + 40 + (Math.abs(h >> 8) % 80)) % 360;
  return [a, b];
}
