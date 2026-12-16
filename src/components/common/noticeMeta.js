import { AlarmClock, Bell, CheckCircle2, Clock, ReceiptText, ShoppingBag, TimerOff, Undo2, Wallet } from 'lucide-react';

/** Biểu tượng + màu theo loại thông báo. */
export const NOTICE_META = {
  order_created: { Icon: ReceiptText, tone: 'bg-brand-soft text-brand-text', label: 'Đơn mới' },
  order_done: { Icon: CheckCircle2, tone: 'bg-brand-soft text-ok', label: 'Hoàn tất' },
  order_refunded: { Icon: Undo2, tone: 'bg-danger-soft text-danger-text', label: 'Hoàn tiền' },
  pickup_soon: { Icon: AlarmClock, tone: 'bg-accent-soft text-accent-text', label: 'Sắp hết giờ' },
  pickup_expired: { Icon: TimerOff, tone: 'bg-danger-soft text-danger-text', label: 'Quá giờ' },
  window_changed: { Icon: Clock, tone: 'bg-accent-soft text-accent-text', label: 'Đổi giờ' },
  wallet_topup: { Icon: Wallet, tone: 'bg-brand-soft text-ok', label: 'Ví' },
  restock: { Icon: ShoppingBag, tone: 'bg-brand-soft text-brand-text', label: 'Có túi' },
  info: { Icon: Bell, tone: 'bg-surface2 text-muted', label: 'Cập nhật' },
};
export const noticeMeta = (kind) => NOTICE_META[kind] ?? NOTICE_META.info;
