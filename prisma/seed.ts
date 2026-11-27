/**
 * Starter catalogue: Blender Studio open movies, all licensed CC BY (© Blender Foundation).
 * Streams are public HLS copies widely used for player testing. Titles without a known
 * stream are listed as "Not streaming yet" until you attach one from /admin.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Quality } from '../src/generated/prisma/client';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

const CREDIT = '© Blender Foundation, studio.blender.org. Licensed CC BY.';

type Seed = {
  title: string;
  year: number;
  runtime: number;
  genres: string[];
  tagline: string;
  overview: string;
  trailerKey?: string;
  featured?: boolean;
  trending?: boolean;
  language?: string;
  stream?: { url: string; quality: Quality; subtitles?: string };
  /** Second server: the Internet Archive's copy (MP4). */
  archive?: string;
  /** Third server: Blender Studio's official YouTube upload. */
  youtube?: string;
};

const ARCHIVE = 'https://archive.org/download/';

const films: Seed[] = [
  {
    title: 'Sintel',
    year: 2010,
    runtime: 15,
    genres: ['Animation', 'Fantasy', 'Adventure'],
    tagline: 'She raised a dragon. Then she lost it.',
    overview:
      'A lonely young woman nurses a wounded baby dragon back to health and names it Scales. When the dragon is snatched away, she sets out across snowfields, deserts and cities to find it, and learns too late what her long search has cost.',
    trailerKey: 'eRsGyueVLvQ',
    featured: true,
    trending: true,
    stream: { url: 'https://bitdash-a.akamaihd.net/content/sintel/hls/playlist.m3u8', quality: 'FHD_1080P' },
    archive: `${ARCHIVE}Sintel/sintel-2048-stereo_512kb.mp4`,
    youtube: 'eRsGyueVLvQ',
  },
  {
    title: 'Big Buck Bunny',
    year: 2008,
    runtime: 10,
    genres: ['Animation', 'Comedy', 'Family'],
    tagline: 'Three bullies picked the wrong rabbit.',
    overview:
      'A big, gentle rabbit enjoys a perfect spring morning until three woodland rodents start tormenting the creatures around him. He decides to fight back, with a set of increasingly elaborate traps.',
    trailerKey: 'YE7VzlLtp-4',
    trending: true,
    stream: { url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', quality: 'FHD_1080P' },
    archive: `${ARCHIVE}BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4`,
    youtube: 'YE7VzlLtp-4',
  },
  {
    title: 'Tears of Steel',
    year: 2012,
    runtime: 12,
    genres: ['Science Fiction', 'Action', 'Drama'],
    tagline: 'To save the world, they need to break up all over again.',
    overview:
      'In a future Amsterdam overrun by giant robots, a team of scientists attempts to rescue the planet by reliving a single painful memory: the day a young couple broke up on a bridge.',
    trailerKey: 'R6MlUcmOul8',
    trending: true,
    stream: {
      url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
      quality: 'FHD_1080P',
    },
    archive: `${ARCHIVE}Tears-of-Steel/tears_of_steel_720p.mp4`,
    youtube: 'R6MlUcmOul8',
  },
  {
    title: 'Elephants Dream',
    year: 2006,
    runtime: 11,
    genres: ['Animation', 'Science Fiction', 'Drama'],
    tagline: 'The machine only works if you believe in it.',
    overview:
      'Two men explore a vast, shifting machine. The older one, Proog, insists he understands it; the younger, Emo, starts to doubt everything he is being shown. The first open movie ever made.',
    archive: `${ARCHIVE}ElephantsDream/ed_hd.mp4`,
  },
  {
    title: 'Cosmos Laundromat',
    year: 2015,
    runtime: 12,
    genres: ['Animation', 'Comedy', 'Fantasy'],
    tagline: 'One sheep. Many lives.',
    overview:
      'On a desolate island, a suicidal sheep named Franck meets a fast-talking salesman who offers him the gift of a lifetime: the chance to try out other lives, one after another.',
    trending: true,
  },
  {
    title: 'Spring',
    year: 2019,
    runtime: 8,
    genres: ['Animation', 'Fantasy', 'Family'],
    tagline: 'Winter has to end somewhere.',
    overview:
      'A shepherd girl and her dog face ancient spirits in the mountains to bring the cycle of the seasons back and let spring return.',
  },
  {
    title: 'Agent 327: Operation Barbershop',
    year: 2017,
    runtime: 4,
    genres: ['Animation', 'Action', 'Comedy'],
    tagline: 'The haircut is a cover story.',
    overview:
      "Agent 327 goes undercover in a quiet barbershop that hides a secret lab, and finds himself in a fight he didn't plan for.",
    trending: true,
  },
  {
    title: 'Hero',
    year: 2018,
    runtime: 4,
    genres: ['Animation', 'Action', 'Fantasy'],
    tagline: 'Every fight has an audience.',
    overview: 'Two young fighters meet in a duel that turns into something neither of them expected.',
  },
  {
    title: 'Coffee Run',
    year: 2020,
    runtime: 3,
    genres: ['Animation', 'Comedy', 'Drama'],
    tagline: 'One more cup and everything will be fine.',
    overview: 'Fueled by caffeine, a young woman races through the memories of a recent breakup.',
  },
  {
    title: 'Sprite Fright',
    year: 2021,
    runtime: 10,
    genres: ['Animation', 'Horror', 'Comedy'],
    tagline: 'Leave no trace. Or else.',
    overview:
      'A group of rowdy teenagers on a woodland trip meet the little moss-covered sprites who live there, and quickly learn the sprites have strong opinions about litter.',
    trending: true,
  },
  {
    title: 'Charge',
    year: 2022,
    runtime: 4,
    genres: ['Animation', 'Action', 'Science Fiction'],
    tagline: 'In the last city, power is everything.',
    overview: 'In a run-down energy-starved future, an old man guards the last working power source from a desperate thief.',
  },
  {
    title: 'Wing It!',
    year: 2023,
    runtime: 4,
    genres: ['Animation', 'Comedy', 'Family'],
    tagline: 'How hard can building a rocket be?',
    overview: 'A cat and a dog on a farm try to build a rocket from junk. What could possibly go wrong?',
  },
];

const series = {
  title: 'Caminandes',
  year: 2013,
  genres: ['Animation', 'Comedy', 'Family'],
  tagline: 'A llama, a fence and a very long day.',
  overview:
    'Koro the llama lives in Patagonia and wants one thing: whatever is on the other side. A short comedy series about a stubborn llama, a busy road and a penguin who will not leave him alone.',
  episodes: [
    { n: 1, title: 'Llama Drama', runtime: 2, year: 2013, overview: 'Koro wants to cross the road. The road has other plans.' },
    { n: 2, title: 'Gran Dillama', runtime: 3, year: 2013, overview: 'An electric fence stands between Koro and the greener grass.' },
    { n: 3, title: 'Llamigos', runtime: 3, year: 2016, overview: 'Winter arrives, and so does a penguin with an eye on the same berries.' },
  ],
};

function slugify(title: string, year: number) {
  return `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}-${year}`;
}

async function main() {
  for (const f of films) {
    const slug = slugify(f.title, f.year);
    const data = {
      title: f.title,
      type: 'MOVIE' as const,
      releaseYear: f.year,
      runtime: f.runtime,
      genres: f.genres,
      tagline: f.tagline,
      overview: f.overview,
      trailerKey: f.trailerKey,
      language: f.language ?? 'English',
      country: 'Netherlands',
      credit: CREDIT,
      isFeatured: f.featured ?? false,
      isTrending: f.trending ?? false,
    };
    const media = await prisma.media.upsert({ where: { slug }, update: data, create: { slug, ...data } });
    await prisma.mediaSource.deleteMany({ where: { mediaId: media.id } });
    if (f.stream) {
      await prisma.mediaSource.create({
        data: { mediaId: media.id, server: 'Main', priority: 0, quality: f.stream.quality, streamUrl: f.stream.url, subtitlesUrl: f.stream.subtitles, license: 'CC BY 3.0' },
      });
    }
    if (f.youtube) {
      await prisma.mediaSource.create({
        data: { mediaId: media.id, provider: 'youtube', server: 'Blender Studio', priority: 2, quality: 'FHD_1080P', streamUrl: `https://www.youtube.com/watch?v=${f.youtube}`, license: 'CC BY 3.0' },
      });
    }
    if (f.archive) {
      await prisma.mediaSource.create({
        data: { mediaId: media.id, server: 'Internet Archive', priority: f.stream ? 1 : 0, quality: 'SD_480P', streamUrl: f.archive, license: 'CC BY 3.0' },
      });
    }
  }

  const slug = slugify(series.title, series.year);
  const data = {
    title: series.title,
    type: 'SERIES' as const,
    releaseYear: series.year,
    genres: series.genres,
    tagline: series.tagline,
    overview: series.overview,
    language: 'No dialogue',
    country: 'Argentina',
    credit: CREDIT,
    isComplete: true,
  };
  const show = await prisma.media.upsert({ where: { slug }, update: data, create: { slug, ...data } });
  for (const ep of series.episodes) {
    await prisma.episode.upsert({
      where: { mediaId_seasonNumber_episodeNumber: { mediaId: show.id, seasonNumber: 1, episodeNumber: ep.n } },
      update: { title: ep.title, overview: ep.overview, runtime: ep.runtime },
      create: { mediaId: show.id, seasonNumber: 1, episodeNumber: ep.n, title: ep.title, overview: ep.overview, runtime: ep.runtime, airDate: new Date(`${ep.year}-06-01`) },
    });
  }

  const count = await prisma.media.count();
  console.log(`Seeded ${count} titles.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
