import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { PAYMENT_LABEL } from '../../data/mockData.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import { findBag } from '../../store/selectors.js';

export default function PendingOrders({ storeId }) {
  const { state, actions, confirm, toast } = useBlindBagStore();
  const orders = state.orders.filter((o) => o.storeId === storeId && o.status === 'pending');

  const cancel = (o) => {
    const bag = findBag(state, o.bagId);
    confirm({
      title: `Hủy suất ${o.id} và hoàn tiền?`,
      body: `Khách được hoàn ${formatVnd(o.unitPrice * o.qty)} về ${PAYMENT_LABEL[o.payment]} (giả lập), đơn chuyển sang “Đã hủy & hoàn tiền”.`,
      checkbox: `Trả ${o.qty} túi về tồn kho “${bag.name}” để bán cho khách khác`,
      actions: [
        { label: 'Giữ đơn', variant: 'ghost' },
        { label: 'Hủy & hoàn tiền', variant: 'danger', onClick: (restock) => { actions.refundOrders([o.id], restock); toast(`Đã hủy ${o.id} và hoàn ${formatVnd(o.unitPrice * o.qty)} cho khách (giả lập).`); } },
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
                <small className="block text-[13px] text-muted">{formatVnd(o.unitPrice * o.qty)} · {PAYMENT_LABEL[o.payment]} · nhận {o.pickupFrom} – {o.pickupTo}</small>
              </div>
              <button type="button" className="btn-danger btn-sm" onClick={() => cancel(o)}>Hủy & hoàn tiền</button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
