import { useState } from 'react';
import { AlertTriangle, Clock, CreditCard, Info, Lock, MapPin, QrCode, Smartphone, Wallet, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { PAYMENTS, REVIEW_CRITERIA, STORES } from '../../data/mockData.js';
import { formatDistance, formatNumber, formatVnd, haversineKm } from '../../utils/timeAndFormat.js';
import { useUserLocation } from '../../hooks/useUserLocation.js';
import { bagStatus, statusText } from '../../utils/bagStatus.js';
import { findBag, selectStoreRating } from '../../store/selectors.js';
import RatingInline from '../common/RatingInline.jsx';
import { useModal } from '../../hooks/useModal.js';
import BagArt from '../common/BagArt.jsx';
import Stepper from '../common/Stepper.jsx';
import DirectionsLink from './DirectionsLink.jsx';

const PAY_ICON = { momo: Wallet, zalopay: Smartphone, vietqr: QrCode, card: CreditCard };

export default function CheckoutModal({ bagId, onClose, onBooked }) {
  const { state, actions, toast } = useBlindBagStore();
  const bag = findBag(state, bagId);
  const store = STORES[bag.storeId];
  const status = bagStatus(bag, state);
  const rating = selectStoreRating(state, bag.storeId);
  const location = useUserLocation();
  const [qty, setQty] = useState(1);
  const [payment, setPayment] = useState('momo');
  const closeRef = useModal(onClose);
  const safeQty = Math.max(1, Math.min(qty, bag.qty));

  const pay = () => {
    const orderId = `BB-${state.orderSeq + 1}`;
    actions.placeOrder({ bagId: bag.id, qty: safeQty, payment, orderId });
    toast(`Đã thanh toán ${formatVnd(bag.price * safeQty)} (giả lập). Mã đơn ${orderId}.`);
    onBooked(orderId);
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="sheet-title" className="absolute inset-x-0 bottom-0 max-h-[92%] overflow-y-auto rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-l-3xl md:rounded-tr-none">
        <div className={`relative aspect-[2/1] cat-${bag.category}`}>
          <BagArt category={bag.category} className="h-full w-full" />
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full bg-white text-slate-900 shadow">
            <X size={22} />
          </button>
        </div>

        <div className="sheet-safe-bottom grid gap-4 px-5 pt-4">
          <div>
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
              {store.name} · <RatingInline avg={rating.avg} count={rating.count} /> · {formatDistance(haversineKm(location, store))}
            </p>
            <h2 id="sheet-title" className="text-2xl font-bold leading-tight">{bag.name}</h2>
            <p className="mt-1 flex gap-1.5 text-sm text-muted"><MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{store.address}</p>
            <DirectionsLink store={store} className="btn-secondary btn-sm mt-2 w-fit" />
          </div>

          <div className="flex items-end justify-between gap-3 border-y border-line py-3">
            <div>
              <s className="text-muted">{formatVnd(bag.originalPrice)}</s>
              <strong className="block text-[32px] font-extrabold leading-none text-accent-text">{formatVnd(bag.price)}</strong>
            </div>
            <div className="text-right">
              <b>{status === 'available' ? `Còn ${bag.qty} túi` : statusText(bag, status, false)}</b>
              <p className="flex items-center justify-end gap-1 text-sm text-muted"><Clock size={14} aria-hidden="true" />Nhận {bag.pickupFrom} – {bag.pickupTo}</p>
            </div>
          </div>

          <div>
            <h3 className="font-bold">Nhóm món dự kiến</h3>
            <p className="text-muted">{bag.description} Món cụ thể tùy lượng dư cuối ngày, đó là điều bất ngờ của túi.</p>
          </div>

          <div>
            <h3 className="font-bold">Khách đánh giá quán</h3>
            <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {REVIEW_CRITERIA.map((c) => (
                <div key={c.id} className="flex justify-between gap-2 border-b border-line py-1">
                  <dt className="text-muted">{c.label}</dt>
                  <dd className="font-bold tabular-nums">{formatNumber(rating.criteria[c.id])}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-xl bg-accent-soft px-4 py-3">
            <h3 className="flex items-center gap-2 font-bold text-accent-text"><AlertTriangle size={18} aria-hidden="true" />Lưu ý dị ứng</h3>
            <p>{bag.allergens} Hỏi nhân viên khi nhận túi nếu bạn dị ứng nặng.</p>
          </div>

          <div>
            <h3 className="flex items-center gap-2 font-bold"><Info size={18} aria-hidden="true" />Quy định nhận túi</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-muted">
              <li>Nhận trực tiếp tại quầy trong khung {bag.pickupFrom} – {bag.pickupTo}. Không giao hàng.</li>
              <li>Đọc mã đơn cho nhân viên, sau đó vuốt xác nhận đã nhận trong Đơn của tôi.</li>
              <li>Quá khung giờ, quán có thể xử lý túi và đơn không được hoàn tiền.</li>
            </ul>
          </div>

          {status === 'available' ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold">Số lượng túi</h3>
                  <p className="text-sm text-muted">Tối đa {bag.qty} túi</p>
                </div>
                <Stepper label="Số lượng túi" value={safeQty} min={1} max={bag.qty} onChange={setQty} />
              </div>

              <fieldset>
                <legend className="mb-2 font-bold">Thanh toán trước (giả lập)</legend>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENTS.map((p) => {
                    const Icon = PAY_ICON[p.id];
                    const on = payment === p.id;
                    return (
                      <label key={p.id} className={`flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 font-medium ${on ? 'border-brand-text bg-brand-soft' : 'border-line'}`}>
                        <input type="radio" name="payment" value={p.id} checked={on} onChange={() => setPayment(p.id)} className="h-5 w-5 shrink-0 accent-[#0F766E]" />
                        <Icon size={18} className="shrink-0 text-brand-text" aria-hidden="true" />
                        {p.label}
                      </label>
                    );
                  })}
                </div>
                <p className="mt-2 text-sm text-muted">Không nhận tiền mặt khi lấy túi để tránh giữ chỗ ảo. Nếu quán báo hết hàng, bạn được hoàn tiền tự động.</p>
              </fieldset>

              <div className="flex justify-between text-lg font-bold">
                <span>Tổng thanh toán</span>
                <span className="tabular-nums">{formatVnd(bag.price * safeQty)}</span>
              </div>
              <button type="button" className="btn-primary" onClick={pay}>Thanh toán giữ chỗ · {formatVnd(bag.price * safeQty)}</button>
            </>
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-surface2 p-4 font-semibold">
              <Lock size={18} aria-hidden="true" />
              {status === 'upcoming' && `Mở bán lúc ${bag.openAt}. Chưa thể thanh toán trước giờ mở bán.`}
              {status === 'sold_out' && 'Đã hết túi hôm nay. Bật “Nhắc khi có lại” ở thẻ túi để được báo.'}
              {status === 'closed' && 'Quán nghỉ bán hôm nay theo lịch.'}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
