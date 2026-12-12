import { ArrowRight, Clock, MapPin } from 'lucide-react';
import { CATEGORY_LABEL } from '../../data/mockData.js';
import { isLowStock, statusText } from '../../utils/bagStatus.js';
import { discountPercent, formatVnd } from '../../utils/timeAndFormat.js';
import BagArt from '../common/BagArt.jsx';
import StatusBadge from '../common/StatusBadge.jsx';
import { CLEARED_FILTERS } from '../../store/selectors.js';
import DemoLink from './DemoLink.jsx';

/** Túi đang mở bán: đọc thẳng từ state chung, đặt túi trong Demo xong quay lại sẽ thấy số túi đổi theo. */
export default function LiveBagsSection({ live }) {
  const top = live.slice(0, 3);
  return (
    <section id="tui-dang-ban" className="band scroll-mt-20 py-14" aria-labelledby="lp-live-title">
      <div className="container-app">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="lp-live-title" className="text-[clamp(26px,3.4vw,38px)] font-extrabold leading-tight">Túi giờ vàng đang mở bán</h2>
            <p className="mt-2 max-w-[65ch] text-muted">Dữ liệu demo dùng chung với bản demo: đặt giữ chỗ hay báo hết suất trong Demo, số túi ở đây cập nhật theo.</p>
          </div>
          <DemoLink route={{ mode: 'customer', tab: 'explore', ...CLEARED_FILTERS }} className="btn-secondary">Xem tất cả {live.length} suất<ArrowRight size={18} aria-hidden="true" /></DemoLink>
        </div>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {top.map(({ bag, store, status }) => {
            const low = isLowStock(bag, status);
            const canBuy = status === 'available';
            return (
              <li key={bag.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                <div className={`relative aspect-[16/8] cat-${bag.category}`}>
                  <BagArt category={bag.category} className={`h-full w-full ${canBuy ? '' : 'opacity-60 grayscale'}`} />
                  <StatusBadge status={status} low={low} className="absolute left-3 top-3">
                    {canBuy && !low ? `Giảm ${discountPercent(bag)}%` : statusText(bag, status, low)}
                  </StatusBadge>
                </div>
                <div className="flex flex-1 flex-col gap-1 p-4">
                  <h3 className="text-[17px] font-bold">{store.name} · <span className="font-semibold text-muted">{bag.name}</span></h3>
                  <p className="flex items-center gap-1.5 text-sm text-muted"><MapPin size={14} aria-hidden="true" />{store.district} · {CATEGORY_LABEL[bag.category]}</p>
                  <p className="flex items-center gap-1.5 text-sm text-muted"><Clock size={14} aria-hidden="true" />Nhận túi {bag.pickupFrom} – {bag.pickupTo}</p>
                  <p className="mt-1 flex items-end justify-between">
                    <span><s className="block text-sm text-muted">{formatVnd(bag.originalPrice)}</s><b className="text-2xl font-extrabold text-accent-text">{formatVnd(bag.price)}</b></span>
                    <b className="text-sm text-accent-text">{canBuy ? `Còn ${bag.qty} túi` : statusText(bag, status, false)}</b>
                  </p>
                  <DemoLink route={{ mode: 'customer', tab: 'explore', openBagId: bag.id }} className={`mt-3 ${canBuy ? 'btn-primary' : 'btn-secondary'}`}>
                    {canBuy ? 'Đặt giữ chỗ trong Demo' : 'Xem chi tiết trong Demo'}
                  </DemoLink>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
