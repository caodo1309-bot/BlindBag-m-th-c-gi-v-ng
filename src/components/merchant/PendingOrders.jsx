import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { PAYMENT_LABEL } from '../../data/mockData.js';
import { orderMoney } from '../../store/walletLedger.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import { findBag } from '../../store/selectors.js';

export default function PendingOrders({ storeId }) {
  const { state, actions, confirm, toast } = useBlindBagStore();
  const orders = state.orders.filter((o) => o.storeId === storeId && o.status === 'pending');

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
    <section aria-labelledby="po-title">
      <h2 id="po-title" className="mb-3 text-xl font-bold">Đơn đang chờ nhận</h2>
      <div className="panel px-4 py-1">
        {orders.length === 0 && <p className="py-3 text-muted">Chưa có đơn nào đang chờ nhận.</p>}
        {orders.map((o) => {
          const bag = findBag(state, o.bagId);
          return (
            <div key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-line py-3 [&+&]:border-t">
              <div>
                <strong>{o.id}</strong> · {bag.name} × {o.qty}
                {o.pickupMethod === 'shipper' && (
                  <span className="mt-1 block w-fit rounded-lg bg-accent-soft px-2 py-1 text-[13px] font-bold text-accent-text" data-testid="shipper-note">
                    🛵 Khách nhờ tài xế lấy hộ — đối chiếu đúng mã {o.id} trước khi giao, không thu tiền tài xế
                  </span>
                )}
                <small className="block text-[13px] text-muted">{formatVnd(o.unitPrice * o.qty)} · {PAYMENT_LABEL[o.payment]} · nhận {o.pickupFrom} – {o.pickupTo}</small>
              </div>
              {o.settlement === 'settled'
                ? <span className="max-w-[140px] text-right text-[13px] text-muted">Đã đối soát (quá giờ nhận), không hủy được</span>
                : <button type="button" className="btn-danger btn-sm" onClick={() => cancel(o)}>Hủy & hoàn tiền</button>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
