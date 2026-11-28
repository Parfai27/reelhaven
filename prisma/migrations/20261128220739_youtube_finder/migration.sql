-- CreateTable
CREATE TABLE "YouTubeSearch" (
    "id" SERIAL NOT NULL,
    "mediaId" INTEGER NOT NULL,
    "episodeId" INTEGER,
    "query" TEXT NOT NULL,
    "results" JSONB NOT NULL,
    "dismissed" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "YouTubeSearch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "YouTubeSearch_createdAt_idx" ON "YouTubeSearch"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "YouTubeSearch_mediaId_episodeId_key" ON "YouTubeSearch"("mediaId", "episodeId");
