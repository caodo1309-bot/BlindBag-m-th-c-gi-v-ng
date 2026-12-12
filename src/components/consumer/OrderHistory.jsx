import { CheckCircle2, PenLine, Star, Undo2 } from 'lucide-react';
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, REFUND_ETA, STORES } from '../../data/mockData.js';
import { formatNumber, formatVnd } from '../../utils/timeAndFormat.js';
import { reviewAverage } from '../../utils/rating.js';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { findBag } from '../../store/selectors.js';

function HistoryItem({ order: o, highlight, onReview }) {
  const { state } = useBlindBagStore();
  const bag = findBag(state, o.bagId);
  const refunded = o.status === 'refunded';
  const review = state.reviews[o.id];
  return (
    <li className={`flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5 px-4 py-3.5 ${refunded ? 'border-l-4 border-l-[#DC2626]' : ''} ${highlight ? 'bg-brand-soft' : ''}`}>
      <div className="min-w-[180px] flex-1">
        <strong>{STORES[o.storeId].name}</strong> · {bag.name} × {o.qty}
        <div className="text-sm text-muted">{o.id} · {ORDER_STATUS_LABEL[o.status]} · {o.closedAt}</div>
      </div>
      <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-bold ${refunded ? 'bg-danger-soft text-danger-text' : 'bg-brand-soft text-ok'}`}>
        {refunded ? <Undo2 size={14} aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}
        {refunded ? 'Đã hoàn tiền (giả lập)' : 'Đã hoàn tất'}
      </span>
      {refunded && o.refund && (
        <p className="basis-full rounded-lg bg-danger-soft px-3 py-1.5 text-sm text-danger-text">
          Lý do: {o.refund.reason}. Đã hoàn {formatVnd(o.refund.amount)} về {PAYMENT_LABEL[o.refund.method]} lúc {o.refund.at} — {REFUND_ETA[o.refund.method]} (giả lập).
        </p>
      )}
      {o.status === 'done' && (
        <div className="flex basis-full flex-wrap items-center justify-between gap-2 rounded-lg bg-surface2 px-3 py-2">
          {review ? (
            <span className="flex flex-wrap items-center gap-x-2 text-sm">
              <span className="inline-flex items-center gap-1 font-bold"><Star size={16} className="fill-gold text-gold" aria-hidden="true" />{formatNumber(reviewAverage(review))} / 5</span>
              <span className="text-muted">Bạn đã đánh giá{review.tags.length ? ` · ${review.tags.join(', ')}` : ''}</span>
            </span>
          ) : (
            <span className="text-sm text-muted">Bạn chưa đánh giá túi này</span>
          )}
          <button type="button" className={`${review ? 'btn-secondary' : 'btn-primary'} btn-sm`} onClick={() => onReview(o.id)}>
            {review ? <PenLine size={16} aria-hidden="true" /> : <Star size={16} aria-hidden="true" />}
            {review ? 'Xem / Sửa đánh giá' : 'Đánh giá túi'}
          </button>
        </div>
      )}
    </li>
  );
}

/** Lịch sử: tách nhóm "Đã hủy & hoàn tiền" và "Đã hoàn tất" để đơn bị hủy nổi rõ. */
export default function OrderHistory({ orders, flashOrderId, onReview }) {
  if (!orders.length) return <p className="text-muted">Chưa có đơn nào.</p>;
  const groups = [
    { status: 'refunded', items: orders.filter((o) => o.status === 'refunded') },
    { status: 'done', items: orders.filter((o) => o.status === 'done') },
  ].filter((g) => g.items.length);
  return (
    <div className="grid gap-4">
      {groups.map((g) => (
        <section key={g.status} aria-label={ORDER_STATUS_LABEL[g.status]}>
          <h3 className="mb-2 font-semibold text-muted">{ORDER_STATUS_LABEL[g.status]} ({g.items.length})</h3>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {g.items.map((o) => <HistoryItem key={o.id} order={o} highlight={flashOrderId === o.id} onReview={onReview} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
