import { Copy, PackagePlus, Pencil, Repeat } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { ALLERGEN_LABEL, CATEGORY_LABEL } from '../../data/mockData.js';
import { payoutPreview } from '../../utils/bagForm.js';
import { discountPercent, formatVnd } from '../../utils/timeAndFormat.js';
import BagImage from '../common/BagImage.jsx';

/**
 * Tab 2 – Sản phẩm & Giá: mọi mẫu túi của quán (đang bật và tạm ẩn).
 * Tạo túi mới · Chỉnh sửa giá/thông tin · Nhân bản nhanh (vd Túi Nhỏ 29.000đ → Túi Gia Đình 59.000đ) · Công tắc Bật/Tắt mở bán.
 */
export default function MerchantBagsTab({ storeId, onCreate, onEdit, onDuplicate }) {
  const { state, actions, toast } = useBlindBagStore();
  const bags = state.bags.filter((b) => b.storeId === storeId);
  const on = bags.filter((b) => b.isActive !== false).length;

  const toggle = (b) => {
    const next = b.isActive === false;
    actions.setBagActive(b.id, next);
    const pending = state.orders.filter((o) => o.bagId === b.id && o.status === 'pending').length;
    toast(next
      ? `Đã bật mở bán “${b.name}”.`
      : `Đã tạm ẩn “${b.name}” — khách không thấy túi này nữa.${pending ? ` ${pending} đơn đã đặt vẫn giao bình thường.` : ''}`);
  };

  return (
    <section aria-labelledby="bags-title" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="bags-title" className="text-xl font-bold">Sản phẩm & Giá</h2>
          <p className="text-sm text-muted">{bags.length} mẫu túi · {on} đang mở bán · {bags.length - on} tạm ẩn</p>
        </div>
        <button type="button" className="btn-primary" onClick={onCreate}><PackagePlus size={20} aria-hidden="true" />Tạo túi mới</button>
      </div>

      {bags.length === 0 && (
        <div className="panel grid justify-items-start gap-2 p-5">
          <p className="font-semibold">Quán chưa có mẫu túi nào.</p>
          <p className="text-muted">Tạo túi đầu tiên: đặt tên, giá gốc – giá giờ vàng, số túi mỗi ngày và khung giờ nhận. Mất khoảng 1 phút.</p>
          <button type="button" className="btn-primary" onClick={onCreate}><PackagePlus size={20} aria-hidden="true" />Tạo túi đầu tiên</button>
        </div>
      )}

      <ul className="grid gap-3 md:grid-cols-2">
        {bags.map((b) => {
          const active = b.isActive !== false;
          const net = payoutPreview(b.price, state.commissionRate)?.net ?? 0;
          return (
            <li key={b.id} className={`panel grid gap-3 p-3.5 sm:p-4 ${active ? '' : 'bg-surface2'}`} data-testid="bag-item">
              <div className="flex gap-3">
                <div className={`relative h-20 w-24 shrink-0 overflow-hidden rounded-xl cat-${b.category}`}>
                  <BagImage image={b.image} category={b.category} dimmed={!active} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold leading-snug">{b.name}</h3>
                  <p className="text-sm text-muted">{CATEGORY_LABEL[b.category]}</p>
                  <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                    <strong className="text-lg font-extrabold tabular-nums text-accent-text">{formatVnd(b.price)}</strong>
                    <s className="text-sm text-muted">{formatVnd(b.originalPrice)}</s>
                    <span className="text-sm font-bold text-brand-text">−{discountPercent(b)}%</span>
                  </p>
                </div>
              </div>
              <p className="text-sm text-muted">
                Thực nhận <b className="text-ink">{formatVnd(net)}</b>/túi · {b.dailyQty} túi/ngày · nhận {b.pickupFrom} – {b.pickupTo}
                {b.saleOpen ? ` · mở bán ${b.saleOpen}` : ''}
                {b.isRecurring !== false && <span className="ml-1 inline-flex items-center gap-1 font-semibold text-brand-text"><Repeat size={13} aria-hidden="true" />Lặp lại mỗi ngày</span>}
              </p>
              {b.allergenTags?.length > 0 && (
                <ul className="flex flex-wrap gap-1.5" aria-label="Tag dị ứng">
                  {b.allergenTags.map((t) => <li key={t} className="rounded-full bg-surface2 px-2 py-0.5 text-[13px] font-semibold">{ALLERGEN_LABEL[t]}</li>)}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <label className="mr-auto flex min-h-[44px] cursor-pointer items-center gap-2.5 font-semibold">
                  <input type="checkbox" role="switch" className="h-6 w-11 cursor-pointer accent-brand" checked={active} onChange={() => toggle(b)} aria-label={`Mở bán ${b.name}`} />
                  <span className={active ? 'text-brand-text' : 'text-muted'}>{active ? 'Đang mở bán' : 'Tạm ẩn'}</span>
                </label>
                <button type="button" className="btn-ghost btn-sm" onClick={() => onDuplicate(b)} aria-label={`Nhân bản ${b.name}`}><Copy size={16} aria-hidden="true" />Nhân bản</button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => onEdit(b)} aria-label={`Sửa ${b.name}`}><Pencil size={16} aria-hidden="true" />Sửa</button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
