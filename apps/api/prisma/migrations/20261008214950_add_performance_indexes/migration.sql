-- CreateIndex
CREATE INDEX "friendships_addresseeId_status_idx" ON "friendships"("addresseeId", "status");

-- CreateIndex
CREATE INDEX "friendships_requesterId_status_idx" ON "friendships"("requesterId", "status");

-- CreateIndex
CREATE INDEX "ratings_movieId_createdAt_idx" ON "ratings"("movieId", "createdAt");

-- CreateIndex
CREATE INDEX "watchlist_items_userId_status_idx" ON "watchlist_items"("userId", "status");
