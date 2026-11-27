-- AlterTable
ALTER TABLE "MediaSource" ADD COLUMN     "priority" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "server" TEXT NOT NULL DEFAULT 'Main';
