-- DropIndex
DROP INDEX "Media_tmdbId_key";

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "nextAirDate" TIMESTAMP(3),
ADD COLUMN     "popularity" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "providers" JSONB,
ADD COLUMN     "providersLink" TEXT,
ADD COLUMN     "releaseDate" TIMESTAMP(3),
ADD COLUMN     "status" TEXT,
ADD COLUMN     "syncedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Episode_airDate_idx" ON "Episode"("airDate");

-- CreateIndex
CREATE INDEX "Media_popularity_idx" ON "Media"("popularity");

-- CreateIndex
CREATE INDEX "Media_nextAirDate_idx" ON "Media"("nextAirDate");

-- CreateIndex
CREATE UNIQUE INDEX "Media_type_tmdbId_key" ON "Media"("type", "tmdbId");
