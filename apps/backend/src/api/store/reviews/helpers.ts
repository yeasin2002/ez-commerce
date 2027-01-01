import { ReviewDTO } from "../../../modules/review/service";

/** A review as its author sees it. */
export const toOwnReview = ({ id, rating, title, content, status, created_at }: ReviewDTO) => ({
  id,
  rating,
  title,
  content,
  status,
  created_at,
});

export const getAverage = (ratings: { rating: number; count: number }[]) => {
  const count = ratings.reduce((sum, rating) => sum + rating.count, 0);
  const stars = ratings.reduce((sum, rating) => sum + rating.rating * rating.count, 0);
  return { average: count ? Math.round((stars / count) * 10) / 10 : null, count };
};
