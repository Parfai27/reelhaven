-- CreateEnum
CREATE TYPE "MediaType" AS ENUM ('MOVIE', 'SERIES');

-- CreateEnum
CREATE TYPE "Quality" AS ENUM ('UHD_4K', 'FHD_1080P', 'HD_720P', 'SD_480P');

-- CreateTable
CREATE TABLE "Media" (
    "id" SERIAL NOT NULL,
    "tmdbId" INTEGER,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "type" "MediaType" NOT NULL,
    "tagline" TEXT,
    "overview" TEXT,
    "releaseYear" INTEGER NOT NULL,
    "runtime" INTEGER,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "posterUrl" TEXT,
    "backdropUrl" TEXT,
    "trailerKey" TEXT,
    "language" TEXT NOT NULL DEFAULT 'English',
    "country" TEXT NOT NULL DEFAULT 'United States',
    "genres" TEXT[],
    "credit" TEXT,
    "isFeatured" BOOLEAN NOT NULL DEFAULT false,
    "isTrending" BOOLEAN NOT NULL DEFAULT false,
    "isComplete" BOOLEAN NOT NULL DEFAULT false,
    "newEpisodes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Episode" (
    "id" SERIAL NOT NULL,
    "mediaId" INTEGER NOT NULL,
    "seasonNumber" INTEGER NOT NULL,
    "episodeNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "overview" TEXT,
    "runtime" INTEGER,
    "stillUrl" TEXT,
    "airDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Episode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaSource" (
    "id" SERIAL NOT NULL,
    "mediaId" INTEGER NOT NULL,
    "episodeId" INTEGER,
    "quality" "Quality" NOT NULL,
    "streamUrl" TEXT NOT NULL,
    "subtitlesUrl" TEXT,
    "license" TEXT NOT NULL DEFAULT 'CC BY 4.0',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaSource_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Media_tmdbId_key" ON "Media"("tmdbId");

-- CreateIndex
CREATE UNIQUE INDEX "Media_slug_key" ON "Media"("slug");

-- CreateIndex
CREATE INDEX "Media_type_releaseYear_idx" ON "Media"("type", "releaseYear");

-- CreateIndex
CREATE INDEX "Media_language_idx" ON "Media"("language");

-- CreateIndex
CREATE INDEX "Media_isTrending_idx" ON "Media"("isTrending");

-- CreateIndex
CREATE INDEX "Media_isFeatured_idx" ON "Media"("isFeatured");

-- CreateIndex
CREATE UNIQUE INDEX "Episode_mediaId_seasonNumber_episodeNumber_key" ON "Episode"("mediaId", "seasonNumber", "episodeNumber");

-- CreateIndex
CREATE INDEX "MediaSource_quality_idx" ON "MediaSource"("quality");

-- AddForeignKey
ALTER TABLE "Episode" ADD CONSTRAINT "Episode_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaSource" ADD CONSTRAINT "MediaSource_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaSource" ADD CONSTRAINT "MediaSource_episodeId_fkey" FOREIGN KEY ("episodeId") REFERENCES "Episode"("id") ON DELETE CASCADE ON UPDATE CASCADE;
