import { useEffect, useState } from 'react';
import { Compass, Leaf, ReceiptText, Wallet } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import ExploreTab from './ExploreTab.jsx';
import CheckoutModal from './CheckoutModal.jsx';
import OrdersTab from './OrdersTab.jsx';
import ImpactTab from './ImpactTab.jsx';
import CustomerWalletTab from './CustomerWalletTab.jsx';
import NoticeBanner from './NoticeBanner.jsx';

const TABS = [
  { id: 'explore', label: 'Khám phá', Icon: Compass },
  { id: 'orders', label: 'Đơn của tôi', Icon: ReceiptText },
  { id: 'wallet', label: 'Ví', Icon: Wallet },
  { id: 'impact', label: 'Tác động của tôi', Icon: Leaf },
];

export default function ConsumerApp() {
  const { state, actions } = useBlindBagStore();
  const [openBagId, setOpenBagId] = useState(null);
  const [flashOrderId, setFlashOrderId] = useState(null);
  const tab = state.ui.tab;

  // Landing bấm "Đặt giữ chỗ trong Demo" → actions.navigate({ openBagId }) → mở thẳng sheet chi tiết của túi đó.
  // openBagId là lệnh một lần: dùng xong xóa ngay (và store/persistence.js cũng bỏ nó khi tải lại).
  const requestedBag = state.ui.openBagId;
  useEffect(() => {
    if (!requestedBag) return;
    if (state.bags.some((b) => b.id === requestedBag)) setOpenBagId(requestedBag);
    actions.setUi({ openBagId: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedBag]);
  const pending = state.orders.filter((o) => o.status === 'pending').length;
  const unread = state.notices.some((n) => !n.read);

  const goTo = (id) => {
    actions.setUi({ tab: id });
    window.scrollTo(0, 0);
  };

  return (
    <>
      {/* Mobile: thanh tab dưới đáy như app. Desktop: dải tab dưới header. */}
      <nav aria-label="Phân hệ khách hàng" className="band tabbar-safe no-select fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface md:static md:border-0 md:bg-brand">
        <div className="container-app flex md:gap-1">
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => goTo(id)}
                className={`relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold md:min-h-[48px] md:flex-none md:flex-row md:gap-2 md:border-b-[3px] md:px-4 md:text-base ${active ? 'text-brand-text md:border-gold md:text-white' : 'text-muted md:border-transparent md:text-white/75 md:hover:text-white'}`}
              >
                <Icon size={20} aria-hidden="true" />
                {label}
                {id === 'orders' && unread && !active && (
                  <span className="absolute left-[calc(50%+6px)] top-2 h-2.5 w-2.5 rounded-full bg-danger-text md:static" aria-label="Có thông báo mới" />
                )}
                {id === 'orders' && pending > 0 && (
                  <span className="absolute right-[calc(50%-34px)] top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-accent px-1 text-xs font-bold text-white md:static">{pending}</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <NoticeBanner onViewOrders={() => goTo('orders')} />
      {tab === 'explore' && <ExploreTab onOpenBag={setOpenBagId} />}
      {tab === 'orders' && <OrdersTab flashOrderId={flashOrderId} onFlash={setFlashOrderId} onExplore={() => goTo('explore')} />}
      {tab === 'wallet' && <CustomerWalletTab />}
      {tab === 'impact' && <ImpactTab />}

      {openBagId && (
        <CheckoutModal
          bagId={openBagId}
          onClose={() => setOpenBagId(null)}
          onBooked={(orderId) => {
            setOpenBagId(null);
            setFlashOrderId(orderId);
            goTo('orders');
            // App native: sau đơn đầu tiên mới hỏi quyền thông báo (nhắc 15 phút trước giờ hết nhận túi).
            import('../../services/pushNotifications.js').then((m) => m.enablePushReminders()).catch(() => {});
          }}
        />
      )}
    </>
  );
}
