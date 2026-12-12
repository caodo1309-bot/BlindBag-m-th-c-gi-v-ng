import { REVIEW_CRITERIA, STORES } from '../data/mockData.js';

const IDS = REVIEW_CRITERIA.map((c) => c.id);
const round1 = (n) => Math.round(n * 10) / 10;
const clamp = (n) => Math.min(5, Math.max(1, n));

export const isScore = (v) => Number.isInteger(v) && v >= 1 && v <= 5;

/** Điểm của một đơn = trung bình cộng 4 tiêu chí (1.0 – 5.0). */
export const reviewAverage = (review) => round1(IDS.reduce((s, id) => s + review.scores[id], 0) / IDS.length);

/**
 * Điểm quán = gộp điểm nền (lượt mẫu) với các đánh giá trong app, TÍNH RIÊNG từng tiêu chí:
 *   tiêu chí_c = (điểm_nền_c × số_lượt_nền + Σ điểm_c của đánh giá app) / (số_lượt_nền + số đánh giá app)
 *   tổng = trung bình 4 tiêu chí, làm tròn 1 chữ số, kẹp trong 1.0 – 5.0.
 * Luôn tính lại từ danh sách reviews nên sửa đánh giá không bao giờ bị cộng trùng.
 */
export function storeRating(reviews, storeId) {
  const base = STORES[storeId].ratingBase;
  const list = Object.values(reviews).filter((r) => r.storeId === storeId);
  const count = base.count + list.length;
  const criteria = Object.fromEntries(
    IDS.map((id) => [id, clamp(round1((base.criteria[id] * base.count + list.reduce((s, r) => s + r.scores[id], 0)) / count))]),
  );
  const avg = clamp(round1(IDS.reduce((s, id) => s + criteria[id], 0) / IDS.length));
  return { avg, count, appCount: list.length, criteria };
}

/** Điểm riêng một suất túi, chỉ từ đánh giá trong app (suất không có điểm nền). */
export function bagRating(reviews, bagId) {
  const list = Object.values(reviews).filter((r) => r.bagId === bagId);
  if (!list.length) return { avg: null, count: 0 };
  return { avg: clamp(round1(list.reduce((s, r) => s + reviewAverage(r), 0) / list.length)), count: list.length };
}
