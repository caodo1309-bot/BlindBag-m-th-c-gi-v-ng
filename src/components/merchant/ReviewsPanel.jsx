import { Star } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { REVIEW_CRITERIA } from '../../data/mockData.js';
import { formatNumber } from '../../utils/timeAndFormat.js';
import { reviewAverage } from '../../utils/rating.js';
import { findBag, selectStoreRating, selectStoreReviews } from '../../store/selectors.js';

/** Điểm 4 tiêu chí và nhận xét mới nhất của quán — tự cập nhật khi khách gửi / sửa đánh giá. */
export default function ReviewsPanel({ storeId }) {
  const { state } = useBlindBagStore();
  const rating = selectStoreRating(state, storeId);
  const recent = selectStoreReviews(state, storeId).slice(0, 4);

  return (
    <section aria-labelledby="rv-panel-title">
      <h2 id="rv-panel-title" className="mb-3 flex items-center gap-2 text-xl font-bold"><Star size={22} aria-hidden="true" />Đánh giá của khách</h2>
      <div className="panel grid gap-4 p-4">
        <div className="flex items-end gap-3">
          <strong className="text-[40px] font-extrabold leading-none tabular-nums">{formatNumber(rating.avg)}</strong>
          <span className="pb-1 text-sm text-muted">/ 5 · {rating.count} lượt, trong đó {rating.appCount} lượt từ app</span>
        </div>
        <div className="grid gap-2">
          {REVIEW_CRITERIA.map((c) => (
            <div key={c.id} className="grid grid-cols-[minmax(0,130px)_minmax(0,1fr)_34px] items-center gap-2 text-sm">
              <span>{c.label}</span>
              <span className="h-2.5 rounded-full bg-surface2"><span className="block h-full rounded-full bg-gold" style={{ width: `${(rating.criteria[c.id] / 5) * 100}%` }} /></span>
              <b className="text-right tabular-nums">{formatNumber(rating.criteria[c.id])}</b>
            </div>
          ))}
        </div>
        <div>
          <h3 className="mb-1 text-sm font-semibold text-muted">Nhận xét mới trong app</h3>
          {recent.length === 0 && <p className="text-sm text-muted">Chưa có khách nào đánh giá qua app.</p>}
          <ul className="divide-y divide-line">
            {recent.map((r) => (
              <li key={r.orderId} className="py-2 text-sm">
                <span className="font-bold">★ {formatNumber(reviewAverage(r))}</span> · {r.orderId} · {findBag(state, r.bagId).name}
                {r.tags.length > 0 && <span className="block text-muted">{r.tags.join(' · ')}</span>}
                {r.note && <span className="block italic">“{r.note}”</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
