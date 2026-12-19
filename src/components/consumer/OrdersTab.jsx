import { useState } from 'react';
import { History } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import Container from '../common/Container.jsx';
import { ORDER_STATUS_LABEL } from '../../data/mockData.js';
import OrderCard from './OrderCard.jsx';
import OrderHistory from './OrderHistory.jsx';
import ReviewModal from './ReviewModal.jsx';
import BookShipperModal from './BookShipperModal.jsx';

const SectionTitle = ({ children, count }) => (
  <h2 className="mb-3 mt-7 flex items-center gap-2.5 text-xl font-bold">
    {children}
    <span className="rounded-full bg-brand-soft px-2.5 text-[15px] text-brand-text">{count}</span>
  </h2>
);

export default function OrdersTab({ flashOrderId, onFlash, onExplore }) {
  const { state, openCenter } = useBlindBagStore();
  const unreadCount = state.notices.filter((n) => !n.read).length;
  const pending = state.orders.filter((o) => o.status === 'pending');
  const closed = state.orders.filter((o) => o.status !== 'pending');
  const [reviewOrderId, setReviewOrderId] = useState(null);
  const [shipperOrderId, setShipperOrderId] = useState(null);
  // Chỉ đơn đang chờ nhận (paid_pending_pickup) mới nhờ shipper được; đơn vừa đổi trạng thái → modal tự đóng.
  const shipperOrder = pending.find((o) => o.id === shipperOrderId);

  return (
    <Container className="py-6 md:py-8" innerClassName="max-w-[820px]">
      <h1 className="text-[clamp(28px,4vw,40px)] font-extrabold leading-tight">Đơn của tôi</h1>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[15px]">
        <History size={18} className="text-muted" aria-hidden="true" />
        <span className="text-muted">Lịch sử biến động đơn hàng:</span>
        <button type="button" className="min-h-[44px] font-semibold text-brand-text underline" onClick={openCenter}>
          {state.notices.length} thông báo{unreadCount ? ` (${unreadCount} chưa đọc)` : ''}
        </button>
      </div>

      <SectionTitle count={pending.length}>{ORDER_STATUS_LABEL.pending}</SectionTitle>
      {pending.length ? (
        <div className="grid gap-4">
          {pending.map((o) => <OrderCard key={o.id} order={o} flash={flashOrderId === o.id} onPickedUp={onFlash} onBookShipper={() => setShipperOrderId(o.id)} />)}
        </div>
      ) : (
        <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-line px-4 py-8 text-center">
          <h3 className="text-lg font-bold">Chưa có túi nào đang chờ nhận</h3>
          <p className="text-muted">Đặt giữ chỗ một túi giờ vàng, rồi ghé quán đúng khung giờ để nhận.</p>
          <button type="button" className="btn-primary mt-1" onClick={onExplore}>Khám phá túi giờ vàng</button>
        </div>
      )}

      <SectionTitle count={closed.length}>Đã hoàn tất / Đã hủy</SectionTitle>
      <OrderHistory orders={closed} flashOrderId={flashOrderId} onReview={setReviewOrderId} />
      {shipperOrder && <BookShipperModal order={shipperOrder} onClose={() => setShipperOrderId(null)} />}
      {reviewOrderId && <ReviewModal orderId={reviewOrderId} onClose={() => setReviewOrderId(null)} />}
    </Container>
  );
}
