import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Bike, Check, ClipboardCopy, Clock, Copy, Map, Navigation, Package, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useNow } from '../../hooks/useClock.js';
import { useModal } from '../../hooks/useModal.js';
import { selectStore } from '../../store/selectors.js';
import {
  DELIVERY_APPS, copyText, driverDirectionsUrl, driverNote, fullAddress, openDeliveryApp, pickupSummary, placeUrl, shipperTiming,
} from '../../utils/deliveryApps.js';

/** Một dòng thông tin + nút Sao chép 1 chạm (vùng bấm 48px, đặt bên phải cho ngón cái). */
function CopyRow({ label, value, copied, onCopy, mono = false }) {
  return (
    <div className="flex items-center gap-2 border-line py-2.5 [&+&]:border-t">
      <div className="min-w-0 flex-1">
        <dt className="text-[13px] text-muted">{label}</dt>
        <dd className={`break-words font-semibold ${mono ? 'font-mono tracking-wide' : ''}`} data-selectable>{value}</dd>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className={`flex min-h-[48px] min-w-[84px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-bold ${copied ? 'border-ok bg-brand-soft text-ok' : 'border-line text-brand-text'}`}
        aria-label={`Sao chép ${label}`}
      >
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        {copied ? 'Đã chép' : 'Sao chép'}
      </button>
    </div>
  );
}

const TIMING_STYLE = {
  early: 'bg-brand-soft text-brand-text',
  ok: 'bg-accent-soft text-accent-text',
  urgent: 'bg-danger-soft text-danger-text',
  closed: 'bg-danger-soft text-danger-text',
};

/**
 * "Nhờ Shipper lấy hộ": khách tự đặt tài xế trên Grab / Ahamove (tự trả phí ship, BlindBag không gọi API nào).
 * Modal gom sẵn thông tin lấy hàng để sao chép, mở nhanh app giao hàng và chỉ đường Google Maps,
 * và báo cho quán biết sẽ có tài xế đến lấy (order.pickupMethod = 'shipper').
 */
export default function BookShipperModal({ order, onClose }) {
  const { state, actions, toast } = useBlindBagStore();
  const now = useNow();
  const closeRef = useModal(onClose);
  const [copiedKey, setCopiedKey] = useState(null);
  const store = selectStore(state, order.storeId);
  const timing = shipperTiming(order, now);
  const isShipper = order.pickupMethod === 'shipper';
  const closed = timing.state === 'closed';

  const fields = [
    { key: 'name', label: 'Tên quán', value: store.name },
    { key: 'address', label: 'Địa chỉ lấy hàng', value: fullAddress(store) },
    store.phone && { key: 'phone', label: 'Số điện thoại quán', value: store.phone, mono: true },
    { key: 'code', label: 'Mã đơn BlindBag', value: `#${order.id}`, mono: true },
    { key: 'note', label: 'Ghi chú cho tài xế', value: driverNote(order) },
  ].filter(Boolean);

  const copy = async (key, label, value) => {
    const ok = await copyText(value);
    if (!ok) {
      toast('Không sao chép được trên thiết bị này. Hãy chạm giữ vào dòng chữ để chép thủ công.');
      return;
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1800);
    toast(`Đã sao chép ${label.toLowerCase()}.`, 2200);
  };

  // Mở app giao hàng = khách đã quyết định nhờ tài xế → báo quán. Sao chép sẵn toàn bộ thông tin để dán ngay trong app.
  const openApp = async (app) => {
    if (!isShipper) actions.setPickupMethod(order.id, 'shipper');
    const ok = await copyText(pickupSummary(order, store));
    toast(ok ? `Đã chép thông tin lấy hàng — dán vào ghi chú trên ${app.label.replace('Mở ', '')}.` : `Đang mở ${app.label.replace('Mở ', '')}…`, 3200);
    openDeliveryApp(app);
  };

  const timingText = {
    early: `Túi được giao từ ${order.pickupFrom}. Hẹn tài xế đến quán trong khung ${order.pickupFrom} – ${order.pickupTo}, đến sớm sẽ phải chờ.`,
    ok: `Vui lòng đặt tài xế trước ${timing.bookBy} để kịp đến quán trước ${order.pickupTo} (hết giờ nhận túi, quán có thể đóng cửa).`,
    urgent: `Chỉ còn ${timing.minutesLeft} phút tới ${order.pickupTo}: tài xế có thể không kịp. Gọi quán báo trước hoặc tự đến nhận.`,
    closed: `Đã quá ${order.pickupTo} — hết giờ nhận túi hôm nay, không nên đặt tài xế nữa.`,
  }[timing.state];

  return createPortal(
    <div className="fixed inset-0 z-[60] text-ink">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="shipper-title" className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-l-3xl md:rounded-tr-none">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div className="min-w-0">
            <h2 id="shipper-title" className="flex items-center gap-2 text-xl font-bold"><Bike size={22} aria-hidden="true" />Nhờ Shipper lấy hộ</h2>
            <p className="truncate text-sm text-muted">{store.name} · đơn #{order.id}</p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface2">
            <X size={22} />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto px-5 pb-4 pt-4">
          <p role="status" data-testid="shipper-timing" className={`flex gap-2 rounded-xl px-3 py-2.5 text-[15px] ${TIMING_STYLE[timing.state]}`}>
            {timing.state === 'urgent' || closed ? <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> : <Clock size={18} className="mt-0.5 shrink-0" aria-hidden="true" />}
            <span>{timingText}</span>
          </p>

          <section aria-labelledby="pickup-info-title">
            <div className="flex items-center justify-between gap-2">
              <h3 id="pickup-info-title" className="flex items-center gap-2 font-bold"><Package size={18} aria-hidden="true" />Thông tin lấy hàng</h3>
              <button type="button" className="min-h-[44px] px-1 text-sm font-bold text-brand-text underline" onClick={() => copy('all', 'Toàn bộ thông tin', pickupSummary(order, store))}>
                <ClipboardCopy size={16} className="mr-1 inline" aria-hidden="true" />Chép tất cả
              </button>
            </div>
            <dl className="rounded-2xl border border-line px-3">
              {fields.map((f) => (
                <CopyRow key={f.key} label={f.label} value={f.value} mono={f.mono} copied={copiedKey === f.key} onCopy={() => copy(f.key, f.label, f.value)} />
              ))}
            </dl>
            <p className="mt-2 text-sm text-muted">
              Phí ship do bạn trả trực tiếp trên app giao hàng. Túi đã thanh toán trên BlindBag nên tài xế <b>không ứng tiền</b> cho quán.
              {' '}<a className="font-semibold text-brand-text underline" href={placeUrl(store)} target="_blank" rel="noopener noreferrer">Vị trí quán trên bản đồ</a>
            </p>
          </section>

          <p className={`rounded-xl px-3 py-2.5 text-sm ${isShipper ? 'bg-brand-soft' : 'bg-surface2 text-muted'}`} data-testid="shipper-flag">
            {isShipper
              ? <>✓ Đã báo quán: <b>tài xế sẽ đến lấy hộ</b> đơn #{order.id}. Quán sẽ đối chiếu mã đơn trước khi giao. <button type="button" className="font-semibold text-brand-text underline" onClick={() => actions.setPickupMethod(order.id, 'self')}>Tôi tự đến nhận</button></>
              : <>Khi bạn mở Grab hoặc Ahamove, BlindBag sẽ báo quán rằng có tài xế đến lấy hộ đơn này.</>}
          </p>
        </div>

        {/* Thanh hành động dính đáy: trong tầm ngón cái khi cầm máy một tay. */}
        <div className="grid gap-2 border-t border-line bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-3">
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(DELIVERY_APPS).map(([id, app]) => (
              <button key={id} type="button" disabled={closed} onClick={() => openApp(app)}
                className="btn-primary">
                <Bike size={18} aria-hidden="true" />{app.label}
              </button>
            ))}
          </div>
          <a className="btn-secondary" href={driverDirectionsUrl(store)} target="_blank" rel="noopener noreferrer" aria-label={`Mở chỉ đường cho tài xế tới ${store.name} trên Google Maps (mở tab mới)`}>
            <Navigation size={18} aria-hidden="true" />Mở Chỉ đường cho tài xế<Map size={16} aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>,
    document.body,
  );
}
