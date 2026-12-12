import { AlarmClock, Hourglass, TimerOff } from 'lucide-react';
import { usePickupPhase } from '../../hooks/useClock.js';
import { formatCountdown } from '../../utils/timeAndFormat.js';

export default function PickupCountdown({ order }) {
  const { phase, left, untilOpen } = usePickupPhase(order);

  if (phase === 'expired') {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-danger-soft px-4 py-3 text-danger-text">
        <TimerOff size={22} aria-hidden="true" />
        <strong>Đã quá giờ nhận túi</strong>
        <span className="text-sm">Khung nhận kết thúc lúc {order.pickupTo}. Liên hệ quán nếu bạn đang trên đường tới.</span>
      </div>
    );
  }
  if (phase === 'soon' || phase === 'critical') {
    const red = phase === 'critical';
    return (
      <div role="timer" aria-live="off" className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-4 py-3 text-white ${red ? 'bg-[#DC2626]' : 'bg-accent'}`}>
        <AlarmClock size={22} aria-hidden="true" className="motion-safe:animate-pulse" />
        <strong className="flex-1">Sắp hết giờ nhận túi – còn dưới 15 phút</strong>
        <span className="rounded-lg bg-black/20 px-2.5 py-1 text-2xl font-extrabold tabular-nums" aria-label={`Còn ${Math.ceil(left / 60)} phút`}>{formatCountdown(left)}</span>
      </div>
    );
  }
  return (
    <p className="flex items-center gap-2 text-sm text-muted">
      <Hourglass size={16} aria-hidden="true" />
      {phase === 'before'
        ? <>Chưa tới giờ nhận · mở quầy sau <b className="tabular-nums text-ink">{formatCountdown(untilOpen)}</b></>
        : <>Đang trong khung nhận · còn <b className="tabular-nums text-ink">{formatCountdown(left)}</b> trước {order.pickupTo}</>}
    </p>
  );
}
