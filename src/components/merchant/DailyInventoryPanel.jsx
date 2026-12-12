import InventoryRow from './InventoryRow.jsx';

/**
 * Suất túi hôm nay của cửa hàng: mỗi dòng quản lý số túi (+/−), khung giờ nhận, mở bán ngay,
 * và "Hết hàng hôm nay" (hủy + hoàn tiền giả lập cho các đơn đang chờ nhận).
 */
export default function DailyInventoryPanel({ bags }) {
  return (
    <section aria-labelledby="inv-title">
      <h2 id="inv-title" className="mb-3 text-xl font-bold">Suất túi hôm nay</h2>
      {bags.length ? (
        <div className="grid gap-3">
          {bags.map((b) => <InventoryRow key={b.id} bag={b} />)}
        </div>
      ) : (
        <p className="panel p-5 text-muted">Cửa hàng chưa có suất túi nào hôm nay.</p>
      )}
    </section>
  );
}
