import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { ORDER_STATUS_LABEL, PAYMENT_LABEL } from '../../data/mockData.js';
import { orderMoney } from '../../store/walletLedger.js';
import { findBag } from '../../store/selectors.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import { matchOrderCode } from '../../utils/orderCode.js';

const FILTERS = [
  { id: 'pending', label: 'Đang chờ nhận' },
  { id: 'done', label: 'Đã giao' },
  { id: 'refunded', label: 'Đã hủy & hoàn tiền' },
];
const STATUS_TONE = { pending: 'bg-brand-soft text-brand-text', done: 'bg-surface2 text-muted', refunded: 'bg-danger-soft text-danger-text' };

/** Tab 3 – Đơn hàng tại quầy: lọc theo trạng thái + tìm nhanh theo mã đơn để đối chiếu giao túi trong vài giây. */
export default function MerchantOrdersTab({ storeId }) {
  const { state, actions, confirm, toast } = useBlindBagStore();
  const [filter, setFilter] = useState('pending');
  const [query, setQuery] = useState('');
  const all = state.orders.filter((o) => o.storeId === storeId);
  const counts = Object.fromEntries(FILTERS.map((f) => [f.id, all.filter((o) => o.status === f.id).length]));
  const searching = query.trim() !== '';
  // Đang tìm: tìm trên mọi trạng thái (nhân viên chỉ cần biết đơn có hợp lệ để giao không).
  const list = all.filter((o) => (searching ? matchOrderCode(o.id, query) : o.status === filter));

  const cancel = (o) => {
    const bag = findBag(state, o.bagId);
    confirm({
      title: `Hủy suất ${o.id} và hoàn tiền?`,
      body: `Khách được hoàn 100% ${formatVnd(o.unitPrice * o.qty)} về Ví BlindBag ngay lập tức; ${formatVnd(orderMoney(o, state.commissionRate).net)} doanh thu chờ giao túi của quán bị trừ tương ứng. Đơn chuyển sang “Đã hủy & hoàn tiền”.`,
      checkbox: `Trả ${o.qty} túi về tồn kho “${bag.name}” để bán cho khách khác`,
      actions: [
        { label: 'Giữ đơn', variant: 'ghost' },
        { label: 'Hủy & hoàn tiền', variant: 'danger', onClick: (restock) => { actions.refundOrders([o.id], restock); toast(`Đã hủy ${o.id} và hoàn ${formatVnd(o.unitPrice * o.qty)} về Ví BlindBag của khách.`); } },
      ],
    });
  };

  return (
    <section aria-labelledby="po-title" className="grid gap-4">
      <h2 id="po-title" className="text-xl font-bold">Đơn hàng tại quầy</h2>

      <div className="relative">
        <Search size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input type="search" className="field h-14 pl-11 pr-12 text-lg font-semibold" value={query} onChange={(e) => setQuery(e.target.value)}
          placeholder="Mã đơn hoặc 4 số cuối" aria-label="Tìm nhanh theo mã đơn" autoComplete="off" autoCapitalize="characters" enterKeyHint="search" />
        {searching && (
          <button type="button" onClick={() => setQuery('')} aria-label="Xóa tìm kiếm" className="absolute right-1.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted"><X size={20} /></button>
        )}
      </div>

      {!searching && (
        <div role="tablist" aria-label="Lọc đơn theo trạng thái" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" role="tab" aria-selected={filter === f.id} onClick={() => setFilter(f.id)}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 font-semibold ${filter === f.id ? 'border-brand bg-brand text-white' : 'border-line bg-surface'}`}>
              {f.label} <span className="tabular-nums opacity-80">({counts[f.id]})</span>
            </button>
          ))}
        </div>
      )}
      {searching && <p className="text-sm text-muted" role="status">{list.length ? `Tìm thấy ${list.length} đơn khớp “${query.trim()}”.` : `Không có đơn nào khớp “${query.trim()}” ở quán này — kiểm tra lại mã trên điện thoại khách.`}</p>}

      <ul className="grid gap-3">
        {!searching && list.length === 0 && <li className="panel p-5 text-muted">Không có đơn “{FILTERS.find((f) => f.id === filter).label.toLowerCase()}”.</li>}
        {list.map((o) => {
          const bag = findBag(state, o.bagId);
          return (
            <li key={o.id} className="panel grid gap-2 p-4" data-testid="order-row">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-2xl font-extrabold tracking-wide tabular-nums">{o.id}</strong>
                <span className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${STATUS_TONE[o.status]}`}>{o.status === 'done' ? 'Đã giao' : ORDER_STATUS_LABEL[o.status]}</span>
              </div>
              <p className="font-semibold">{bag.name} × {o.qty}</p>
              {o.pickupMethod === 'shipper' && o.status === 'pending' && (
                <p className="w-fit rounded-lg bg-accent-soft px-2.5 py-1.5 text-[15px] font-bold text-accent-text" data-testid="shipper-note">
                  🛵 Khách nhờ tài xế lấy hộ — đối chiếu đúng mã {o.id} trước khi giao, không thu tiền tài xế
                </p>
              )}
              <p className="text-sm text-muted">
                {formatVnd(o.unitPrice * o.qty)} · {PAYMENT_LABEL[o.payment]} · đặt {o.placedAt} · nhận {o.pickupFrom} – {o.pickupTo}
                {o.status === 'refunded' && o.refund ? ` · ${o.refund.reason}` : ''}
              </p>
              {o.status === 'pending' && (
                o.settlement === 'settled'
                  ? <p className="text-sm text-muted">Đã đối soát (quá giờ nhận), không hủy được.</p>
                  : <button type="button" className="btn-danger btn-sm w-fit" onClick={() => cancel(o)}>Hủy & hoàn tiền</button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
