/** Refreshes ratings (OMDb), official trailers (KinoCheck) and free sources (Watchmode). Run: npm run enrich */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { enrichCatalog } from '../src/lib/enrich';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

enrichCatalog(prisma, (m) => console.log(m))
  .then((r) => {
    console.log(`Done: ratings ${r.ratings}, trailers ${r.videos}, free sources ${r.free}.`);
    if (r.skipped.length) console.log(`Skipped: ${r.skipped.join(', ')}`);
  })
  .catch((e) => {
    console.error((e as Error).message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());