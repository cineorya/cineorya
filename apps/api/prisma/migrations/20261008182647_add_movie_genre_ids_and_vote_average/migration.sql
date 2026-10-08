-- AlterTable
ALTER TABLE "movies" ADD COLUMN     "genreIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN     "voteAverage" DOUBLE PRECISION;
