import { useState } from 'react';
import { CheckCheck, Trash2, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useModal } from '../../hooks/useModal.js';
import { noticeMeta } from './noticeMeta.js';

/** Hộp thư thông báo: lịch sử biến động đơn + cảnh báo sát giờ, đánh dấu đã đọc hoặc xóa. */
export default function NotificationCenter({ onClose }) {
  const { state, actions } = useBlindBagStore();
  const [filter, setFilter] = useState('all');
  const closeRef = useModal(onClose);
  const unread = state.notices.filter((n) => !n.read).length;
  const list = filter === 'unread' ? state.notices.filter((n) => !n.read) : state.notices;

  const viewOrder = (n) => {
    actions.markNoticeRead(n.id);
    actions.setUi({ mode: 'customer', tab: n.kind === 'restock' ? 'explore' : 'orders' });
    onClose();
    window.scrollTo(0, 0);
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="nc-title" className="absolute inset-x-0 bottom-0 flex max-h-[92%] flex-col rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-l-3xl md:rounded-tr-none">
        <header className="grid gap-3 border-b border-line px-5 pb-3 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="nc-title" className="text-2xl font-bold">Thông báo</h2>
              <p className="text-sm text-muted">{unread} chưa đọc · {state.notices.length} thông báo · giờ theo đồng hồ của app</p>
            </div>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface2"><X size={22} /></button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[['all', 'Tất cả'], ['unread', `Chưa đọc (${unread})`]].map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`chip ${filter === id ? 'border-brand bg-brand text-white' : ''}`}>{label}</button>
            ))}
            <span className="flex-1" />
            <button type="button" className="btn-ghost btn-sm" disabled={!unread} onClick={() => actions.markAllNoticesRead()}><CheckCheck size={16} aria-hidden="true" />Đọc tất cả</button>
            <button type="button" className="btn-danger btn-sm" disabled={!state.notices.length} onClick={() => actions.clearNotices()}><Trash2 size={16} aria-hidden="true" />Xóa hết</button>
          </div>
        </header>

        <ul className="sheet-safe-bottom flex-1 divide-y divide-line overflow-y-auto">
          {list.length === 0 && (
            <li className="px-5 py-10 text-center text-muted">{filter === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Chưa có thông báo nào. Cập nhật đơn hàng và cảnh báo sát giờ nhận túi sẽ hiện ở đây.'}</li>
          )}
          {list.map((n) => {
            const { Icon, tone, label } = noticeMeta(n.kind);
            return (
              <li key={n.id} className={`grid grid-cols-[40px_minmax(0,1fr)] gap-3 px-5 py-4 ${n.read ? '' : 'bg-brand-soft/0'}`}>
                <span className={`grid h-10 w-10 place-items-center rounded-full ${tone}`}><Icon size={20} aria-hidden="true" /></span>
                <div className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-x-2">
                    {!n.read && <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-label="Chưa đọc" />}
                    <strong className={n.read ? 'font-semibold text-muted' : ''}>{n.title}</strong>
                  </div>
                  <p className="text-[15px]">{n.text}</p>
                  {n.action && <p className="text-sm text-muted">→ {n.action}</p>}
                  <p className="text-xs text-muted">{label} · {n.at || 'Không rõ thời điểm'}{n.atIso ? ` · ghi lúc ${new Date(n.atIso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} giờ thiết bị` : ''}</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {n.orderId && <button type="button" className="btn-secondary btn-sm" onClick={() => viewOrder(n)}>Xem đơn</button>}
                    {n.kind === 'restock' && <button type="button" className="btn-secondary btn-sm" onClick={() => viewOrder(n)}>Đến Khám phá</button>}
                    {!n.read && <button type="button" className="btn-ghost btn-sm" onClick={() => actions.markNoticeRead(n.id)}>Đánh dấu đã đọc</button>}
                    <button type="button" className="btn-ghost btn-sm" aria-label={`Xóa thông báo ${n.title}`} onClick={() => actions.dismissNotice(n.id)}><Trash2 size={16} aria-hidden="true" />Xóa</button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-line px-5 py-3 text-xs text-muted">Xóa thông báo không làm nó xuất hiện lại. Toàn bộ thông báo, thời điểm và hoàn tiền là dữ liệu giả lập.</p>
      </section>
    </div>
  );
}
