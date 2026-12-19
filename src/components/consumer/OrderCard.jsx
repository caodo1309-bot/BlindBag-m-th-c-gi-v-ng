import { Bike, Clock, MapPin, Wallet } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from '../../data/mockData.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import { findBag, selectStore } from '../../store/selectors.js';
import { usePickupPhase } from '../../hooks/useClock.js';
import SlideToConfirm from './SlideToConfirm.jsx';
import PickupCountdown from './PickupCountdown.jsx';
import DirectionsLink from './DirectionsLink.jsx';

export default function OrderCard({ order, flash, onPickedUp, onBookShipper }) {
  const { state, actions, confirm, toast } = useBlindBagStore();
  const bag = findBag(state, order.bagId);
  const store = selectStore(state, order.storeId);
  const { phase } = usePickupPhase(order);
  const border = flash ? 'border-accent ring-4 ring-accent/20'
    : phase === 'critical' || phase === 'expired' ? 'border-[#DC2626] ring-4 ring-[#DC2626]/15'
    : phase === 'soon' ? 'border-accent ring-4 ring-accent/20' : 'border-line';

  const pickup = () => {
    actions.confirmPickup(order.id);
    toast(`Đã nhận túi ${order.id}. Cảm ơn bạn đã giải cứu thực phẩm!`);
    onPickedUp(order.id);
  };

  const confirmByButton = () =>
    confirm({
      title: `Xác nhận đã nhận túi ${order.id}?`,
      body: 'Chỉ xác nhận khi bạn đã cầm túi trên tay tại quầy. Sau khi xác nhận, đơn chuyển sang Đã hoàn tất.',
      actions: [{ label: 'Chưa nhận', variant: 'ghost' }, { label: 'Đã nhận túi', variant: 'primary', onClick: pickup }],
    });

  const info = [
    { Icon: Clock, label: 'Khung giờ nhận túi', value: `${order.pickupFrom} – ${order.pickupTo} hôm nay` },
    { Icon: MapPin, label: 'Địa chỉ', value: store.address },
    { Icon: Wallet, label: 'Đã thanh toán', value: `${formatVnd(order.unitPrice * order.qty)} · ${PAYMENT_LABEL[order.payment]}` },
  ];

  return (
    <article className={`grid gap-4 rounded-2xl border bg-surface p-4 shadow-card md:p-5 ${border}`}>
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <span className="mb-1 inline-block rounded-full bg-brand-soft px-2.5 py-0.5 text-[13px] font-bold text-brand-text">{ORDER_STATUS_LABEL.pending}</span>
          {order.pickupMethod === 'shipper' && (
            <span className="mb-1 ml-1.5 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[13px] font-bold text-accent-text"><Bike size={13} aria-hidden="true" />Tài xế lấy hộ</span>
          )}
          <h3 className="text-lg font-bold">{store.name}</h3>
          <p>{bag.name} × {order.qty}</p>
          <p className="text-sm text-muted">Đặt lúc {order.placedAt}</p>
        </div>
        <div className="rounded-xl bg-accent-soft px-4 py-2 text-right">
          <span className="block text-[13px] text-muted">Mã đơn</span>
          <strong className="text-2xl tracking-wide text-accent-text">{order.id}</strong>
        </div>
      </div>

      <PickupCountdown order={order} />

      <dl className="grid gap-2 sm:grid-cols-3">
        {info.map(({ Icon, label, value }) => (
          <div key={label} className="rounded-xl bg-surface2 px-3 py-2">
            <dt className="flex items-center gap-1.5 text-[13px] text-muted"><Icon size={14} aria-hidden="true" />{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <SlideToConfirm label="Vuốt để xác nhận đã nhận túi" doneLabel="Đã xác nhận nhận túi" onConfirm={pickup} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <DirectionsLink store={store} />
          {onBookShipper && phase !== 'expired' && (
            <button type="button" className="btn-secondary btn-sm" onClick={onBookShipper}>
              <Bike size={18} aria-hidden="true" />Nhờ Shipper lấy hộ
            </button>
          )}
        </div>
        <button type="button" className="min-h-[44px] px-1 font-semibold text-brand-text underline" onClick={confirmByButton}>Xác nhận bằng nút</button>
      </div>
      <p className="text-sm text-muted">Chỉ xác nhận khi nhân viên đã trao túi cho bạn tại quầy.</p>
    </article>
  );
}
