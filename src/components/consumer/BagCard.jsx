import { Bell, BellRing, Clock, MapPin } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { CATEGORY_LABEL } from '../../data/mockData.js';
import { discountPercent, formatDistance, formatVnd } from '../../utils/timeAndFormat.js';
import { isLowStock, statusText } from '../../utils/bagStatus.js';
import BagArt from '../common/BagArt.jsx';
import RatingInline from '../common/RatingInline.jsx';
import { selectStoreRating } from '../../store/selectors.js';
import StatusBadge from '../common/StatusBadge.jsx';

export default function BagCard({ bag, store, status, distanceKm, onOpen }) {
  const { state, actions, toast } = useBlindBagStore();
  const rating = selectStoreRating(state, bag.storeId);
  const low = isLowStock(bag, status);
  const available = status === 'available';
  const dimmed = status === 'sold_out' || status === 'closed' || status === 'ended';

  const toggleNotify = () => {
    actions.toggleNotify(bag.id);
    toast(bag.notify ? 'Đã tắt nhắc.' : `Sẽ nhắc bạn khi ${store.name} có túi.`);
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
      <button type="button" onClick={onOpen} aria-label={`Xem chi tiết ${bag.name} của ${store.name}`} className={`relative block aspect-video w-full cat-${bag.category}`}>
        <BagArt category={bag.category} className={`h-full w-full ${dimmed ? 'opacity-60 grayscale' : ''}`} />
        <StatusBadge status={status} low={low} className="absolute left-3 top-3">
          {available && !low ? `Giảm ${discountPercent(bag)}%` : statusText(bag, status, low)}
        </StatusBadge>
      </button>

      <div className="flex flex-1 flex-col gap-1.5 px-4 pb-4 pt-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[17px] font-bold leading-snug">{store.name}</h3>
          <RatingInline avg={rating.avg} count={rating.count} className="text-sm" />
        </div>
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
          <MapPin size={14} aria-hidden="true" />
          {store.district} · {formatDistance(distanceKm)} · {CATEGORY_LABEL[bag.category]}
        </p>
        <p className="font-medium">{bag.name}</p>

        <div className="mt-1 flex items-end justify-between gap-2">
          <div>
            <s className="block text-sm text-muted">{formatVnd(bag.originalPrice)}</s>
            <strong className={`text-[26px] font-extrabold leading-none tabular-nums ${dimmed ? 'text-muted' : 'text-accent-text'}`}>{formatVnd(bag.price)}</strong>
          </div>
          <span className={`text-right text-[15px] font-extrabold ${available ? (low ? 'text-accent-text' : 'text-brand-text') : 'text-muted'}`}>
            {available ? `Còn ${bag.qty} túi` : statusText(bag, status, false)}
          </span>
        </div>

        <p className="flex items-center gap-1.5 text-sm text-muted">
          <Clock size={14} aria-hidden="true" />
          Nhận túi <b className="font-semibold text-ink">{bag.pickupFrom} – {bag.pickupTo}</b>
        </p>

        <div className="mt-auto grid gap-2 pt-2">
          {available ? (
            <button type="button" className="btn-primary" onClick={onOpen}>Đặt giữ chỗ</button>
          ) : (
            <>
              <button type="button" className="btn bg-surface2 text-muted" disabled>
                {status === 'upcoming' ? `Mở bán lúc ${bag.openAt}` : status === 'closed' ? 'Quán nghỉ bán hôm nay' : status === 'ended' ? `Đã qua giờ nhận (${bag.pickupTo})` : 'Đã hết túi'}
              </button>
              {status !== 'closed' && status !== 'ended' && (
                <button type="button" aria-pressed={bag.notify} onClick={toggleNotify} className={`btn-ghost btn-sm ${bag.notify ? 'border-brand-text bg-brand-soft text-brand-text' : ''}`}>
                  {bag.notify ? <BellRing size={18} aria-hidden="true" /> : <Bell size={18} aria-hidden="true" />}
                  {bag.notify ? 'Đã bật nhắc' : status === 'upcoming' ? 'Nhắc khi mở bán' : 'Nhắc khi có lại'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}
