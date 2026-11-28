-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "awards" TEXT,
ADD COLUMN     "cast" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "director" TEXT,
ADD COLUMN     "freeAt" TIMESTAMP(3),
ADD COLUMN     "freeSources" JSONB,
ADD COLUMN     "imdbId" TEXT,
ADD COLUMN     "omdbAt" TIMESTAMP(3),
ADD COLUMN     "rated" TEXT,
ADD COLUMN     "ratings" JSONB,
ADD COLUMN     "videos" JSONB,
ADD COLUMN     "videosAt" TIMESTAMP(3);
