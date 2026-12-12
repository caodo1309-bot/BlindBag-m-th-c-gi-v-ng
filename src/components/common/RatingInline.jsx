import { Star } from 'lucide-react';
import { formatNumber } from '../../utils/timeAndFormat.js';

/** Điểm sao + số lượt, ví dụ "★ 4,7 (37)". */
export default function RatingInline({ avg, count, className = '' }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 font-bold ${className}`} aria-label={`Đánh giá ${formatNumber(avg)} trên 5 sao, ${count} lượt`}>
      <Star size={16} className="fill-gold text-gold" aria-hidden="true" />
      {formatNumber(avg)}
      <span className="font-medium text-muted">({count})</span>
    </span>
  );
}
