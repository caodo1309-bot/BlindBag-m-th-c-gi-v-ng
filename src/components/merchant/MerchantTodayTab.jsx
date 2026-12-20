import { EyeOff, PackagePlus } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { selectStoreRefunds, selectStoreSummary } from '../../store/selectors.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import InventoryRow from './InventoryRow.jsx';
import ReviewsPanel from './ReviewsPanel.jsx';

/**
 * Tab 1 – Hôm nay: thống kê gọn trong ngày + danh sách túi đang mở bán với thao tác 1 chạm
 * (−1 / +1 tồn kho, Báo hết hàng hôm nay → hủy & hoàn tiền tự động vào Ví BlindBag của khách).
 */
export default function MerchantTodayTab({ storeId, onEdit, onCreate, onGoTab }) {
  const { state } = useBlindBagStore();
  const summary = selectStoreSummary(state, storeId);
  const refunds = selectStoreRefunds(state, storeId);
  const active = summary.bags.filter((b) => b.isActive !== false);
  const hidden = summary.bags.length - active.length;
  const stock = active.reduce((s, b) => s + b.qty, 0);
  const pending = state.orders.filter((o) => o.storeId === storeId && o.status === 'pending');

  const tiles = [
    { id: 'sold', value: `${summary.sold} / ${summary.sold + stock}`, label: 'Túi đã bán / tổng suất' },
    { id: 'pending', value: pending.length, label: 'Đơn chờ khách tới lấy', go: 'orders' },
    { id: 'net', value: formatVnd(summary.net), label: 'Doanh thu ròng tạm tính', gold: true },
  ];

  return (
    <div className="grid gap-6">
      <section aria-labelledby="today-stats" className="grid gap-2">
        <h2 id="today-stats" className="sr-only">Tổng quan hôm nay</h2>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {tiles.map((t) => {
            const body = (
              <>
                <strong className={`block text-[clamp(18px,5vw,30px)] font-extrabold leading-tight tabular-nums ${t.gold ? 'text-brand-text' : ''}`} data-testid={`stat-${t.id}`}>{t.value}</strong>
                <span className="text-[13px] leading-snug text-muted sm:text-sm">{t.label}</span>
              </>
            );
            return t.go ? (
              <button key={t.id} type="button" onClick={() => onGoTab(t.go)} className="panel min-h-[88px] p-3 text-left sm:p-4">{body}</button>
            ) : (
              <div key={t.id} className={`panel min-h-[88px] p-3 sm:p-4 ${t.gold ? 'bg-brand-soft' : ''}`}>{body}</div>
            );
          })}
        </div>
        <p className="text-sm text-muted">
          GMV {formatVnd(summary.gmv)} − phí nền tảng {state.commissionRate}% ({formatVnd(summary.commission)}).{' '}
          {refunds.count > 0 ? `Đã hủy & hoàn ${refunds.count} đơn (${formatVnd(refunds.amount)}) — đã trừ khỏi số liệu.` : 'Hôm nay chưa có đơn bị hủy & hoàn tiền.'}
        </p>
      </section>

      <section aria-labelledby="inv-title" className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="inv-title" className="text-xl font-bold">Suất túi hôm nay</h2>
          <button type="button" className="btn-secondary btn-sm" onClick={onCreate}><PackagePlus size={18} aria-hidden="true" />Tạo túi mới</button>
        </div>
        {active.length ? (
          active.map((b) => <InventoryRow key={b.id} bag={b} onEdit={onEdit} />)
        ) : (
          <p className="panel p-5 text-muted">Chưa có túi nào đang mở bán. Bấm “Tạo túi mới” hoặc bật túi ở tab Sản phẩm & Giá.</p>
        )}
        {hidden > 0 && (
          <button type="button" className="flex min-h-[44px] items-center gap-2 text-sm font-semibold text-brand-text underline" onClick={() => onGoTab('products')}>
            <EyeOff size={16} aria-hidden="true" />{hidden} túi đang tạm ẩn — bật lại ở Sản phẩm & Giá
          </button>
        )}
      </section>

      <ReviewsPanel storeId={storeId} />
    </div>
  );
}
