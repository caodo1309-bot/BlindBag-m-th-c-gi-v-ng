import { useRef, useState } from 'react';
import { AlertTriangle, Clock, Info, Loader2, Lock, MapPin, QrCode, Smartphone, Wallet, X, Zap } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useWallet } from '../../hooks/useWallet.js';
import { ALLERGEN_LABEL, CHECKOUT_PAYMENTS, REVIEW_CRITERIA } from '../../data/mockData.js';
import { WALLET_LIMITS, WALLET_SCOPE_NOTE } from '../../store/walletLedger.js';
import { newIdempotencyKey } from '../../utils/walletErrors.js';
import { formatDistance, formatNumber, formatVnd, haversineKm } from '../../utils/timeAndFormat.js';
import { useUserLocation } from '../../hooks/useUserLocation.js';
import { bagStatus, statusText } from '../../utils/bagStatus.js';
import { findBag, selectStore, selectStoreRating } from '../../store/selectors.js';
import RatingInline from '../common/RatingInline.jsx';
import { useModal } from '../../hooks/useModal.js';
import BagImage from '../common/BagImage.jsx';
import Stepper from '../common/Stepper.jsx';
import DirectionsLink from './DirectionsLink.jsx';
import TopUpSheet from './TopUpSheet.jsx';

const PAY_ICON = { wallet: Wallet, momo: Smartphone, vietqr: QrCode };
const PAY_HINT = {
  momo: 'Mở app MoMo để xác nhận, đơn tự cập nhật khi thanh toán xong',
  vietqr: 'Quét mã VietQR bằng app ngân hàng, tự xác nhận khi nhận tiền',
};
const PAY_SHORT = { wallet: 'bằng Ví', momo: 'qua MoMo', vietqr: 'qua VietQR' };
/** Gợi ý số tiền nạp nhanh: phần còn thiếu, làm tròn lên bội số 10.000đ. */
const topUpFor = (shortfall) => Math.max(WALLET_LIMITS.minTopup, Math.ceil(shortfall / 10000) * 10000);

export default function CheckoutModal({ bagId, onClose, onBooked }) {
  const { state, toast } = useBlindBagStore();
  const { customer, bookBag, busy } = useWallet();
  const bag = findBag(state, bagId);
  const store = selectStore(state, bag.storeId);
  const status = bagStatus(bag, state);
  const rating = selectStoreRating(state, bag.storeId);
  const location = useUserLocation();
  const [qty, setQty] = useState(1);
  // Mặc định trả bằng Ví nếu đủ tiền cho 1 túi; không thì gợi ý chuyển khoản VietQR.
  const [payment, setPayment] = useState(() => (customer.available >= bag.price ? 'wallet' : 'vietqr'));
  const [error, setError] = useState(null);
  const [topUp, setTopUp] = useState(null); // số tiền gợi ý khi mở khung nạp nhanh
  // Một khóa idempotency cho cả lần đặt này: bấm 2 lần hay bấm lại sau lỗi mạng cũng chỉ tạo 1 đơn, trừ tiền 1 lần.
  const idemKey = useRef(newIdempotencyKey('DAT'));
  const closeRef = useModal(onClose);
  const safeQty = Math.max(1, Math.min(qty, bag.qty));
  const total = bag.price * safeQty;
  const shortfall = Math.max(0, total - customer.available);
  const blocked = payment === 'wallet' && shortfall > 0;
  const paying = busy === 'book';

  const pay = async () => {
    if (paying || blocked) return;
    setError(null);
    try {
      const r = await bookBag({ bagId: bag.id, qty: safeQty, payment, idemKey: idemKey.current });
      toast(r.replayed
        ? `Đơn ${r.orderId} đã được tạo trước đó — không trừ tiền lần 2.`
        : payment === 'wallet'
          ? `Đã trừ ${formatVnd(total)} từ Ví BlindBag. Mã đơn ${r.orderId}.`
          : `Đã nhận thanh toán ${payment === 'momo' ? 'MoMo' : 'VietQR'} ${formatVnd(total)} (giả lập). Mã đơn ${r.orderId}.`);
      onBooked(r.orderId);
    } catch (e) {
      setError(e);
    }
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="sheet-title" className="absolute inset-x-0 bottom-0 max-h-[92%] overflow-y-auto rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-l-3xl md:rounded-tr-none">
        <div className={`relative aspect-[2/1] cat-${bag.category}`}>
          <BagImage image={bag.image} category={bag.category} alt={`Ảnh minh họa ${bag.name}`} />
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
            {bag.allergenTags?.length > 0 && (
              <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Tag dị ứng và chế độ ăn">
                {bag.allergenTags.map((t) => <li key={t} className="rounded-full bg-surface px-2.5 py-1 text-[13px] font-semibold">{ALLERGEN_LABEL[t]}</li>)}
              </ul>
            )}
            <p className="mt-1.5">{bag.allergens || (bag.allergenTags?.length ? '' : 'Quán chưa ghi chú dị ứng.')} Hỏi nhân viên khi nhận túi nếu bạn dị ứng nặng.</p>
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
                <legend className="mb-2 font-bold">Phương thức thanh toán</legend>
                <div className="grid gap-2">
                  {CHECKOUT_PAYMENTS.map((p) => {
                    const Icon = PAY_ICON[p.id];
                    const on = payment === p.id;
                    return (
                      <label key={p.id} className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 ${on ? 'border-brand-text bg-brand-soft' : 'border-line'}`}>
                        <input type="radio" name="payment" value={p.id} checked={on} onChange={() => { setPayment(p.id); setError(null); }} className="h-5 w-5 shrink-0 accent-[#0F766E]" />
                        <Icon size={20} className="shrink-0 text-brand-text" aria-hidden="true" />
                        <span className="flex-1">
                          <span className="block font-semibold">{p.label}</span>
                          <span className="block text-sm text-muted">
                            {p.id === 'wallet'
                              ? <>Số dư: <b className={shortfall > 0 ? 'text-danger-text' : 'text-ink'}>{formatVnd(customer.available)}</b> · trừ ngay, 1 chạm</>
                              : PAY_HINT[p.id]}
                          </span>
                        </span>
                        {p.id === 'wallet' && <Zap size={18} className="shrink-0 text-gold" aria-hidden="true" />}
                      </label>
                    );
                  })}
                </div>

                {payment === 'wallet' && shortfall > 0 && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-danger-text">
                    <span className="font-semibold">Số dư không đủ · còn thiếu {formatVnd(shortfall)}</span>
                    <button type="button" className="btn-primary btn-sm" onClick={() => setTopUp(topUpFor(shortfall))}>
                      <QrCode size={16} aria-hidden="true" />Nạp nhanh qua VietQR
                    </button>
                  </div>
                )}
                {payment === 'wallet' && <p className="mt-2 text-sm text-muted" data-testid="checkout-wallet-scope">{WALLET_SCOPE_NOTE}.</p>}
                <p className="mt-2 text-sm text-muted">Không nhận tiền mặt khi lấy túi để tránh giữ chỗ ảo. Nếu quán báo hết suất, bạn được hoàn 100% về Ví BlindBag ngay lập tức.</p>
              </fieldset>

              <div className="flex justify-between text-lg font-bold">
                <span>Tổng thanh toán</span>
                <span className="tabular-nums">{formatVnd(total)}</span>
              </div>

              {error && (
                <div role="alert" className="grid gap-2 rounded-xl bg-danger-soft px-4 py-3 text-danger-text">
                  <p className="font-semibold">{error.message}</p>
                  {error.code === 'INSUFFICIENT_FUNDS' && (
                    <button type="button" className="btn-secondary btn-sm w-fit" onClick={() => setTopUp(topUpFor(error.detail?.shortfall ?? shortfall))}>Nạp nhanh qua VietQR</button>
                  )}
                </div>
              )}

              <button type="button" className="btn-primary" onClick={pay} disabled={paying || blocked} aria-busy={paying}>
                {paying
                  ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" />Đang xử lý thanh toán…</>
                  : `Thanh toán giữ chỗ ${PAY_SHORT[payment]} · ${formatVnd(total)}`}
              </button>
            </>
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-surface2 p-4 font-semibold">
              <Lock size={18} aria-hidden="true" />
              {status === 'upcoming' && `Mở bán lúc ${bag.openAt}. Chưa thể thanh toán trước giờ mở bán.`}
              {status === 'sold_out' && 'Đã hết túi hôm nay. Bật “Nhắc khi có lại” ở thẻ túi để được báo.'}
              {status === 'closed' && 'Quán nghỉ bán hôm nay theo lịch.'}
              {status === 'hidden' && 'Quán đang tạm ngừng bán túi này.'}
              {status === 'ended' && `Đã qua khung nhận ${bag.pickupFrom} – ${bag.pickupTo} hôm nay nên không thể đặt thêm.`}
            </p>
          )}
        </div>
      </section>
      {topUp && <TopUpSheet suggested={topUp} onClose={() => setTopUp(null)} onDone={() => { setPayment('wallet'); setError(null); }} />}
    </div>
  );
}
