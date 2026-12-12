

/** Giải thích tên ngắn "BlindBag" và tên đầy đủ "BlindBag – Ẩm thực giờ vàng". */
export default function BrandNameSection() {
  return (
    <section id="ten-goi" className="band scroll-mt-20 py-10" aria-labelledby="lp-name-title">
      <div className="container-app grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:items-center">
        <h2 id="lp-name-title" className="text-[clamp(24px,3vw,32px)] font-bold leading-tight">Một thương hiệu, hai cách gọi</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-surface p-4 shadow-card">
            <h3 className="font-bold text-brand-text">BlindBag</h3>
            <p className="text-muted">Tên ngắn trên biểu tượng app và màn hình điện thoại. “Blind bag” là túi bất ngờ: bạn biết nhóm món, quán và giá, còn món cụ thể là điều thú vị khi mở túi.</p>
          </div>
          <div className="rounded-2xl bg-surface p-4 shadow-card">
            <h3 className="font-bold text-brand-text">BlindBag – Ẩm thực giờ vàng</h3>
            <p className="text-muted">Tên đầy đủ trên tiêu đề và trang giới thiệu. “Giờ vàng” là khung cuối ngày khi quán xả món còn dư với giá tốt nhất.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
