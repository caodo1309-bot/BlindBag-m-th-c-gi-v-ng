import { AlertTriangle, Ban, Pencil, PlayCircle, Ticket } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { PAYMENT_LABEL, REFUND_REASON } from '../../data/mockData.js';
import { discountPercent, formatNumber, formatVnd } from '../../utils/timeAndFormat.js';
import { bagStatus, isLowStock } from '../../utils/bagStatus.js';
import { selectBagRating, selectOrdersToCover, selectPendingForBag } from '../../store/selectors.js';
import Stepper from '../common/Stepper.jsx';
import BagImage from '../common/BagImage.jsx';

const PILL = {
  available: 'bg-brand-soft text-brand-text',
  low: 'bg-accent text-white',
  sold_out: 'bg-danger-soft text-danger-text',
  upcoming: 'bg-slate-900 text-white',
  ended: 'bg-slate-600 text-white',
  closed: 'bg-slate-600 text-white',
};

const orderLine = (o) => `${o.id} · ${o.qty} túi · ${formatVnd(o.unitPrice * o.qty)} → hoàn 100% về ${o.settlement === 'escrow' ? 'Ví BlindBag' : PAYMENT_LABEL[o.payment]}`;
const refundTotal = (orders) => orders.reduce((s, o) => s + o.unitPrice * o.qty, 0);

export default function InventoryRow({ bag, onEdit }) {
  const { state, actions, confirm, toast } = useBlindBagStore();
  const status = bagStatus(bag, state);
  const low = isLowStock(bag, status);
  const pending = selectPendingForBag(state, bag.id);
  const reserved = pending.reduce((s, o) => s + o.qty, 0);
  const rating = selectBagRating(state, bag.id);

  const pillText = { available: low ? 'Sắp hết' : 'Đang bán', sold_out: 'Đã hết túi', upcoming: `Tự mở lúc ${bag.openAt}`, closed: 'Nghỉ theo lịch', ended: 'Hết giờ nhận' }[status];

  const doneToast = (orders) =>
    toast(orders.length
      ? `Đã hủy ${orders.length} đơn và hoàn ${formatVnd(refundTotal(orders))} cho khách (giả lập). Suất chuyển sang Đã hết túi.`
      : `Đã báo hết hàng “${bag.name}” hôm nay.`);

  /** Nút "Hết hàng hôm nay": về 0 túi; nếu có đơn đang chờ nhận thì phải xác nhận hủy & hoàn tiền trước. */
  const soldOut = () => {
    if (!pending.length) {
      actions.reportSoldOut(bag.id);
      doneToast([]);
      return;
    }
    confirm({
      title: 'Báo hết suất và hoàn tiền cho khách?',
      body: `“${bag.name}” sẽ về 0 túi và chuyển sang Đã hết túi. ${pending.length} đơn đang chờ nhận (${reserved} túi) sẽ bị hủy với lý do “${REFUND_REASON.soldOut}” và hoàn 100% ngay lập tức:`,
      details: pending.map(orderLine),
      summary: `Tổng hoàn lại (giả lập): ${formatVnd(refundTotal(pending))}`,
      actions: [
        { label: 'Quay lại', variant: 'ghost' },
        { label: `Xác nhận hết suất & hoàn ${pending.length} đơn`, variant: 'danger', onClick: () => { actions.reportSoldOut(bag.id); doneToast(pending); } },
      ],
    });
  };

  /**
   * Nút "−". Khi đã hết túi bán thêm (qty = 0) mà vẫn còn túi khách giữ chỗ, giảm tiếp nghĩa là
   * quán không đủ đồ cho đơn đã đặt → chọn đơn mới nhất để hủy & hoàn tiền (cần xác nhận).
   */
  const setQty = (next) => {
    if (next >= 0) {
      actions.adjustQty(bag.id, next - bag.qty);
      if (next === 0) toast(`“${bag.name}” đã hết túi bán thêm — khách không thể đặt thêm.`);
      return;
    }
    const affected = selectOrdersToCover(state, bag.id, 1);
    confirm({
      title: 'Giảm thấp hơn số túi khách đã giữ chỗ?',
      body: `Khách đã thanh toán giữ ${reserved} túi “${bag.name}”. Giảm thêm 1 túi nghĩa là quán không đủ đồ cho đơn đã đặt. Đơn đặt sau cùng sẽ bị hủy và hoàn tiền (khách đặt sớm được giữ suất):`,
      details: affected.map(orderLine),
      summary: `Tổng hoàn lại (giả lập): ${formatVnd(refundTotal(affected))}`,
      actions: [
        { label: 'Quay lại', variant: 'ghost' },
        { label: `Hủy & hoàn ${affected.length} đơn`, variant: 'danger', onClick: () => { actions.cancelForShortage(bag.id, affected.map((o) => o.id)); doneToast(affected); } },
      ],
    });
  };

  return (
    <article className={`grid gap-3 rounded-2xl border border-line p-3.5 shadow-card sm:p-4 ${status === 'sold_out' ? 'bg-surface2' : 'bg-surface'}`} data-testid="today-row">
      <div className="flex items-start gap-3">
        <div className={`relative h-16 w-20 shrink-0 overflow-hidden rounded-xl cat-${bag.category}`}>
          <BagImage image={bag.image} category={bag.category} dimmed={status === 'sold_out'} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[17px] font-bold leading-snug">{bag.name}</h3>
            <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-bold ${PILL[low ? 'low' : status]}`}>{pillText}</span>
          </div>
          <p className="text-sm text-muted">
            <b className="text-ink">{formatVnd(bag.price)}</b> · giảm {discountPercent(bag)}% · nhận {bag.pickupFrom} – {bag.pickupTo} · đã bán {bag.soldToday}
            {rating.count ? ` · ★ ${formatNumber(rating.avg)}` : ''}
          </p>
        </div>
      </div>

      {low && (
        <p className="flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent-text">
          <AlertTriangle size={16} aria-hidden="true" />Chỉ còn {bag.qty} túi — thêm suất nếu bếp còn đồ dư.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold leading-tight text-muted">Túi<br />còn bán</span>
          <Stepper size="lg" label={`Túi còn bán của ${bag.name}`} value={bag.qty} min={reserved > 0 ? -1 : 0} onChange={setQty} />
        </div>
        {reserved > 0 && (
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <Ticket size={16} aria-hidden="true" />Khách giữ <b className="text-ink">{reserved} túi</b> ({pending.length} đơn)
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {status === 'upcoming' && (
          <button type="button" className="btn-secondary btn-sm" onClick={() => { actions.openNow(bag.id); toast('Đã mở bán ngay.'); }}>
            <PlayCircle size={18} aria-hidden="true" />Mở bán ngay
          </button>
        )}
        <button type="button" className="btn-danger btn-sm flex-1 sm:flex-none" disabled={bag.qty === 0 && reserved === 0} onClick={soldOut}>
          <Ban size={18} aria-hidden="true" />Báo hết hàng hôm nay{reserved > 0 ? ` · hoàn ${pending.length} đơn` : ''}
        </button>
        {onEdit && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => onEdit(bag)} aria-label={`Sửa ${bag.name}`}>
            <Pencil size={16} aria-hidden="true" />Sửa
          </button>
        )}
      </div>
    </article>
  );
}
