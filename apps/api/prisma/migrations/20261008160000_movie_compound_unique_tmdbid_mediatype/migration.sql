-- DropIndex
DROP INDEX "movies_tmdbId_key";

-- CreateIndex
CREATE UNIQUE INDEX "movies_tmdbId_mediaType_key" ON "movies"("tmdbId", "mediaType");
