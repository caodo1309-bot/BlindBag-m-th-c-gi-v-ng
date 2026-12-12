import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { noticeMeta } from '../common/noticeMeta.js';
import Container from '../common/Container.jsx';

/** Banner cố định ở mọi tab Khách hàng: thông báo chưa đọc mới nhất, tới khi được đánh dấu đã đọc. */
export default function NoticeBanner({ onViewOrders }) {
  const { state, actions, openCenter } = useBlindBagStore();
  const unread = state.notices.filter((n) => !n.read);
  if (!unread.length) return null;
  const latest = unread[0];
  const { Icon, tone } = noticeMeta(latest.kind);
  const urgent = ['order_refunded', 'pickup_soon', 'pickup_expired'].includes(latest.kind);

  return (
    <Container className={`py-3 ${urgent ? 'bg-accent-soft' : 'bg-surface2'}`}>
      <div role="status" className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tone}`}><Icon size={20} aria-hidden="true" /></span>
        <div className="min-w-[200px] flex-1 text-[15px]">
          <strong>{latest.title}</strong> <span className="text-sm text-muted">· {latest.at}</span>
          <p>{latest.text}</p>
          {latest.action && <p className="text-sm text-muted">→ {latest.action}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {latest.orderId && <button type="button" className="btn-secondary btn-sm" onClick={() => { actions.markNoticeRead(latest.id); onViewOrders(); }}>Xem đơn</button>}
          {unread.length > 1 && <button type="button" className="btn-ghost btn-sm" onClick={openCenter}>+{unread.length - 1} thông báo khác</button>}
          <button type="button" className="btn-ghost btn-sm" onClick={() => actions.markNoticeRead(latest.id)}>Đã đọc</button>
        </div>
      </div>
    </Container>
  );
}
