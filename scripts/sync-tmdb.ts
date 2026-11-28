/** Brings the catalogue up to date from TMDB. Run: npm run sync */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { runSync } from '../src/lib/tmdb-sync';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

runSync(prisma, 'cli', (m) => console.log(m))
  .then((r) => {
    console.log(`Done in ${r.seconds}s: ${r.movies} movies, ${r.series} series, ${r.episodes} episodes. Removed ${r.removed} titles that don't fit (talk/reality TV, short films, documentaries, short-episode series).`);
    if (r.failed.length) console.log(`${r.failed.length} failed:\n  ${r.failed.slice(0, 10).join('\n  ')}`);
  })
  .catch((e) => {
    console.error((e as Error).message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
