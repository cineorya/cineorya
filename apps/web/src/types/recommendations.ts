export interface RecommendationItem {
  tmdbId: number;
  mediaType: 'MOVIE' | 'TV';
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  rating: number;
  recommendation: {
    score: number;
    reasons: string[];
  };
}

export interface PaginatedRecommendations {
  page: number;
  totalPages: number;
  totalResults: number;
  results: RecommendationItem[];
}
