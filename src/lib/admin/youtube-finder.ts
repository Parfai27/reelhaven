import 'server-only';
import { prisma } from '@/lib/prisma';

/**
 * Finds full-length uploads of a title on YouTube with the official Data API.
 * The admin reviews every result: only uploads by the studio, distributor or creator
 * should be approved. Re-uploads by unrelated channels are pirated and must be dismissed.
 */

const API = 'https://www.googleapis.com/youtube/v3';
export const DAILY_QUOTA = 10_000;
const SEARCH_COST = 100;
const VIDEOS_COST = 1;

/** Words that mean "not the full film". */
const NOT_FULL = /\b(trailers?|teasers?|clips?|scenes?|reviews?|reactions?|reacting|explained|explain|ending|recaps?|recapped|summary|summarized|breakdown|analysis|essay|behind the scenes|making of|interview|soundtrack|ost|edits?|amv|fan ?made|shorts?|preview|promo|featurette|best moments|top \d+|why|how .+ (?:was|became)|ranking|ranked|everything wrong|watch(?:es|ing) .+ for the first time|first time watching|reacts?|mashup|facts?|revis[aã]o|rese[ñn]a|cr[ií]tica|kritik|commentary|podcast)\b/i;
/** Title styles typical of unofficial re-uploads. */
const REUPLOAD_STYLE = /(full movie|full film|4k ultra|ultra hd|\bhd\b|1080p|english sub|subtitles?|dubbed|free movie|watch free|\(\d{4}\)\s*full)/i;
/** YouTube's own paid store: rentals won't play for free on other sites. */
const PAID_STORE = /^youtube movies( & tv)?$/i;

const TRUSTED_KEY = 'yt_trusted_channels';
const BLOCKED_KEY = 'yt_blocked_channels';

type ChannelList = Record<string, string>; // channelId -> title

export async function channelLists() {
  const rows = await prisma.setting.findMany({ where: { key: { in: [TRUSTED_KEY, BLOCKED_KEY] } } });
  const parse = (k: string): ChannelList => {
    try {
      return JSON.parse(rows.find((r) => r.key === k)?.value ?? '{}');
    } catch {
      return {};
    }
  };
  return { trusted: parse(TRUSTED_KEY), blocked: parse(BLOCKED_KEY) };
}

export async function markChannel(kind: 'trusted' | 'blocked', channelId: string, title: string) {
  const lists = await channelLists();
  const add = kind === 'trusted' ? lists.trusted : lists.blocked;
  const remove = kind === 'trusted' ? lists.blocked : lists.trusted;
  add[channelId] = title;
  delete remove[channelId];
  await prisma.$transaction([
    prisma.setting.upsert({ where: { key: TRUSTED_KEY }, update: { value: JSON.stringify(lists.trusted) }, create: { key: TRUSTED_KEY, value: JSON.stringify(lists.trusted) } }),
    prisma.setting.upsert({ where: { key: BLOCKED_KEY }, update: { value: JSON.stringify(lists.blocked) }, create: { key: BLOCKED_KEY, value: JSON.stringify(lists.blocked) } }),
  ]);
}

/** Applies the current trusted/blocked channels to (possibly cached) results. */
export function applyChannelLists(candidates: Candidate[], lists: { trusted: ChannelList; blocked: ChannelList }) {
  return candidates
    .filter((c) => !lists.blocked[c.channelId])
    .map((c) => {
      const trusted = Boolean(lists.trusted[c.channelId]);
      return { ...c, trusted, score: Math.min(100, c.score + (trusted ? 30 : 0)) };
    })
    .sort((a, b) => Number(b.trusted) - Number(a.trusted) || b.score - a.score);
}

export interface Candidate {
  videoId: string;
  title: string;
  channelId: string;
  channelTitle: string;
  publishedAt: string;
  thumbnail: string | null;
  durationSec: number;
  views: number;
  embeddable: boolean;
  blockedInRegion: boolean;
  licensedContent: boolean;
  score: number;
  /** Channel the admin approved before. */
  trusted?: boolean;
  reasons: string[];
  warnings: string[];
}

function key() {
  const k = process.env.YOUTUBE_API_KEY;
  if (!k) throw new Error('Add YOUTUBE_API_KEY to the environment first.');
  return k;
}

const todayKey = () => `yt_quota_${new Date().toISOString().slice(0, 10)}`;

export async function quotaUsed() {
  const row = await prisma.setting.findUnique({ where: { key: todayKey() } });
  return Number(row?.value ?? 0);
}

async function spend(units: number) {
  const k = todayKey();
  const used = (await quotaUsed()) + units;
  await prisma.setting.upsert({ where: { key: k }, update: { value: String(used) }, create: { key: k, value: String(used) } });
}

async function yt<T>(path: string, params: Record<string, string>, cost: number): Promise<T> {
  if ((await quotaUsed()) + cost > DAILY_QUOTA) throw new Error('Today’s YouTube search limit is used up. It resets at midnight Pacific time.');
  const url = new URL(`${API}/${path}`);
  Object.entries(params).forEach(([p, v]) => url.searchParams.set(p, v));
  url.searchParams.set('key', key());
  const res = await fetch(url, { cache: 'no-store' });
  await spend(cost);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string; errors?: { reason?: string }[] } } | null;
    const reason = body?.error?.errors?.[0]?.reason;
    if (reason === 'quotaExceeded') throw new Error('Today’s YouTube search limit is used up. It resets at midnight Pacific time.');
    if (res.status === 400 || res.status === 403) throw new Error(`YouTube refused the request: ${body?.error?.message ?? res.status}. Check YOUTUBE_API_KEY.`);
    throw new Error(`YouTube answered ${res.status}.`);
  }
  return res.json() as Promise<T>;
}

/** ISO 8601 duration (PT1H42M7S) to seconds. */
function seconds(iso: string) {
  const m = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0);
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&amp;|&#39;|&quot;/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');

export interface Target {
  title: string;
  year: number;
  /** Expected length in minutes, if known. */
  runtime: number | null;
  /** For a series episode: show name plus season/episode. */
  episode?: { season: number; episode: number; title: string };
}

export function buildQuery(t: Target) {
  if (t.episode) {
    return `${t.title} season ${t.episode.season} episode ${t.episode.episode} full episode`;
  }
  // Short films are usually titled "short film", not "full movie".
  return t.runtime && t.runtime < 40 ? `${t.title} ${t.year} short film` : `${t.title} ${t.year} full movie`;
}

type SearchList = { items: { id: { videoId: string } }[] };
type VideoList = {
  items: {
    id: string;
    snippet: { title: string; channelId: string; channelTitle: string; publishedAt: string; description: string; thumbnails?: { medium?: { url: string } } };
    contentDetails: { duration: string; licensedContent?: boolean; regionRestriction?: { allowed?: string[]; blocked?: string[] } };
    status: { embeddable: boolean; privacyStatus: string };
    statistics?: { viewCount?: string };
  }[];
};

/** Runs one search (≈101 quota units) and scores the results. */
export async function searchYouTube(t: Target): Promise<{ query: string; candidates: Candidate[] }> {
  const region = (process.env.WATCH_REGION ?? 'US').toUpperCase();
  const query = buildQuery(t);
  const found = await yt<SearchList>(
    'search',
    {
      part: 'id',
      type: 'video',
      q: query,
      maxResults: '15',
      // Full films and episodes: "long" is over 20 minutes, "medium" 4–20 for short episodes.
      // Short films and short episodes (under 20 min) are in YouTube's "medium" bracket.
      videoDuration: t.runtime && t.runtime < 20 ? 'medium' : 'long',
      videoEmbeddable: 'true',
      safeSearch: 'moderate',
      regionCode: region,
    },
    SEARCH_COST
  );
  const ids = found.items.map((i) => i.id.videoId).filter(Boolean);
  if (ids.length === 0) return { query, candidates: [] };

  const details = await yt<VideoList>('videos', { part: 'snippet,contentDetails,status,statistics', id: ids.join(','), maxResults: '50' }, VIDEOS_COST);

  const want = norm(t.title);
  const expected = (t.runtime ?? (t.episode ? 0 : 0)) * 60;

  const candidates = details.items
    .map((v): Candidate => {
      const title = decode(v.snippet.title);
      const durationSec = seconds(v.contentDetails.duration);
      const rr = v.contentDetails.regionRestriction;
      const blockedInRegion = Boolean((rr?.allowed && !rr.allowed.includes(region)) || rr?.blocked?.includes(region));
      const reasons: string[] = [];
      const warnings: string[] = [];
      let score = 0;

      const nt = norm(title);
      if (nt.includes(want)) {
        score += 35;
        reasons.push('Title matches');
      } else warnings.push('Title doesn’t contain the film’s name');

      if (t.episode) {
        const se = new RegExp(`\\b(s0?${t.episode.season}\\s*e0?${t.episode.episode}|episode ${t.episode.episode}\\b|ep\\.? ?${t.episode.episode}\\b)`, 'i');
        if (se.test(title) || norm(title).includes(norm(t.episode.title))) {
          score += 25;
          reasons.push('Episode matches');
        } else warnings.push('Episode number not in the title');
      } else if (`${title} ${v.snippet.description}`.includes(String(t.year))) {
        score += 10;
        reasons.push(`Mentions ${t.year}`);
      }

      if (expected > 0) {
        const diff = Math.abs(durationSec - expected) / expected;
        if (diff <= 0.12) {
          score += 35;
          reasons.push('Length matches the film');
        } else if (diff <= 0.3) {
          score += 10;
          warnings.push('Length is a bit different from the film');
        } else warnings.push(durationSec < expected ? 'Much shorter than the film' : 'Much longer than the film');
      } else if (durationSec >= (t.episode ? 15 : 60) * 60) {
        score += 15;
        reasons.push('Full length');
      }

      if (v.contentDetails.licensedContent) {
        score += 10;
        reasons.push('Uploaded by a YouTube content partner');
      }
      if (NOT_FULL.test(title)) {
        score -= 60;
        warnings.push('Looks like a trailer, clip, recap or review');
      }
      if (REUPLOAD_STYLE.test(title)) {
        score -= 15;
        warnings.push('Title style common in unofficial re-uploads');
      }
      if (!v.status.embeddable) {
        score -= 100;
        warnings.push('Owner doesn’t allow playing it on other sites');
      }
      if (blockedInRegion) {
        score -= 40;
        warnings.push(`Not available in ${region}`);
      }

      return {
        videoId: v.id,
        title,
        channelId: v.snippet.channelId,
        channelTitle: decode(v.snippet.channelTitle),
        publishedAt: v.snippet.publishedAt,
        thumbnail: v.snippet.thumbnails?.medium?.url ?? null,
        durationSec,
        views: Number(v.statistics?.viewCount ?? 0),
        embeddable: v.status.embeddable,
        blockedInRegion,
        licensedContent: Boolean(v.contentDetails.licensedContent),
        score: Math.max(0, Math.min(100, score)),
        reasons,
        warnings,
      };
    })
    .filter((c) => c.embeddable && c.score > 0 && !PAID_STORE.test(c.channelTitle))
    .sort((a, b) => b.score - a.score);

  // Raw results are cached; trusted/blocked channels are applied when shown.
  return { query, candidates };
}
