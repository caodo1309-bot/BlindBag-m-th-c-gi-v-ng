import { useState } from 'react';
import { X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { REVIEW_CRITERIA, REVIEW_TAGS, STORES } from '../../data/mockData.js';
import { formatNumber } from '../../utils/timeAndFormat.js';
import { reviewAverage, storeRating } from '../../utils/rating.js';
import { findBag } from '../../store/selectors.js';
import { useModal } from '../../hooks/useModal.js';
import StarInput from '../common/StarInput.jsx';

const NOTE_MAX = 200;

/** Form đánh giá 4 tiêu chí cho một đơn "Đã hoàn tất". Mở lại để xem / sửa đánh giá đã gửi. */
export default function ReviewModal({ orderId, onClose }) {
  const { state, actions, toast } = useBlindBagStore();
  const order = state.orders.find((o) => o.id === orderId);
  const existing = state.reviews[orderId];
  const bag = findBag(state, order.bagId);
  const store = STORES[order.storeId];
  const [scores, setScores] = useState(existing?.scores ?? {});
  const [tags, setTags] = useState(existing?.tags ?? []);
  const [note, setNote] = useState(existing?.note ?? '');
  const closeRef = useModal(onClose);

  const missing = REVIEW_CRITERIA.filter((c) => !scores[c.id]).length;
  const draftAvg = missing ? null : reviewAverage({ scores });
  const toggleTag = (t) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const submit = (e) => {
    e.preventDefault();
    if (missing) return;
    actions.saveReview({ orderId, scores, tags, note });
    // Tính trước điểm mới của quán để báo ngay trong thông báo xác nhận.
    const next = storeRating({ ...state.reviews, [orderId]: { storeId: order.storeId, bagId: order.bagId, scores } }, order.storeId);
    toast(`${existing ? 'Đã cập nhật' : 'Cảm ơn bạn! Đã lưu'} đánh giá đơn ${orderId} (${formatNumber(draftAvg)}★). ${store.name} hiện ${formatNumber(next.avg)}★ · ${next.count} lượt.`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={submit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="rv-title"
        className="absolute inset-x-0 bottom-0 grid max-h-[92%] gap-4 sheet-safe-bottom overflow-y-auto rounded-t-3xl bg-surface px-5 pt-5 shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[480px] md:rounded-l-3xl md:rounded-tr-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted">{order.id} · nhận {order.closedAt}</p>
            <h2 id="rv-title" className="text-2xl font-bold leading-tight">{existing ? 'Xem / sửa đánh giá' : 'Đánh giá túi'}</h2>
            <p className="text-muted">{store.name} · {bag.name} × {order.qty}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface2"><X size={22} /></button>
        </div>

        <div className="grid gap-4 rounded-2xl border border-line p-4">
          {REVIEW_CRITERIA.map((c) => (
            <StarInput key={c.id} name={`rv-${c.id}`} label={c.label} hint={c.hint} value={scores[c.id]} onChange={(v) => setScores((s) => ({ ...s, [c.id]: v }))} />
          ))}
        </div>

        <fieldset>
          <legend className="mb-2 font-bold">Nhận xét nhanh <span className="font-normal text-muted">(không bắt buộc)</span></legend>
          <div className="flex flex-wrap gap-2">
            {REVIEW_TAGS.map((t) => (
              <button key={t} type="button" aria-pressed={tags.includes(t)} onClick={() => toggleTag(t)} className={`chip ${tags.includes(t) ? 'border-brand bg-brand text-white' : ''}`}>{t}</button>
            ))}
          </div>
        </fieldset>

        <label className="grid gap-1 font-bold">
          Ghi chú thêm <span className="text-sm font-normal text-muted">Không bắt buộc, tối đa {NOTE_MAX} ký tự</span>
          <textarea value={note} maxLength={NOTE_MAX} rows={2} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: túi có 5 món, bánh su kem rất ngon" className="field py-3 font-normal" />
          <span className="justify-self-end text-xs font-normal text-muted">{note.length}/{NOTE_MAX}</span>
        </label>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-surface2 px-4 py-3">
          <span className="font-semibold">Điểm đơn này</span>
          <span className="text-xl font-extrabold">{draftAvg ? `${formatNumber(draftAvg)} / 5` : `Còn ${missing} tiêu chí chưa chấm`}</span>
        </div>
        <button type="submit" className="btn-primary" disabled={missing > 0}>{existing ? 'Lưu thay đổi' : 'Gửi đánh giá'}</button>
        <p className="text-sm text-muted">Đánh giá lưu trên trình duyệt này và cập nhật ngay điểm của quán. Toàn bộ là dữ liệu mô phỏng.</p>
      </form>
    </div>
  );
}
