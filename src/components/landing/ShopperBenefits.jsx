

export default function ShopperBenefits() {
  const items = [
    ['Giá giờ vàng, rõ ràng từ đầu', 'Thấy giá gốc, giá giờ vàng và số túi còn lại trước khi đặt; không phí ẩn.'],
    ['Bất ngờ nhưng không mù mờ', 'Mỗi túi ghi nhóm món dự kiến và lưu ý dị ứng như gluten, sữa, hải sản, đậu phộng.'],
    ['Không lỡ giờ nhận', 'Đồng hồ đếm ngược và thông báo khi còn 15 phút trước khi hết khung nhận.'],
    ['Hoàn tiền tự động', 'Quán báo hết suất thì đơn được hủy và hoàn về đúng ví hoặc thẻ bạn đã trả.'],
  ];
  return (
    <section id="nguoi-san-tui" className="band scroll-mt-20 bg-surface py-14" aria-labelledby="lp-shop-title">
      <div className="container-app">
        <h2 id="lp-shop-title" className="text-[clamp(26px,3.4vw,38px)] font-extrabold leading-tight">Lợi ích cho người săn túi giờ vàng</h2>
        <p className="mt-2 text-muted">Ăn ngon hơn với cùng số tiền, và mỗi túi được nhận là một phần thực phẩm không bị bỏ đi.</p>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(([t, d]) => (
            <li key={t} className="rounded-2xl bg-surface2 p-4"><h3 className="font-bold">{t}</h3><p className="mt-1 text-muted">{d}</p></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
