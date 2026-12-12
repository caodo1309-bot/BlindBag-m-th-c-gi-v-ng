import BagArt from '../common/BagArt.jsx';

/** Minh họa màn hình app (HTML + SVG, không dùng ảnh ngoài). */
export default function PhoneMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[360px]" role="img" aria-label="Minh họa màn hình BlindBag: túi bánh ngọt cuối ngày của một tiệm bánh ở Quận 3, giá 49.000₫ thay vì 150.000₫, còn 2 túi, nhận 19:30 – 21:00">
      <div className="rounded-[44px] border-[10px] border-slate-900 bg-bg shadow-2xl" aria-hidden="true">
        <div className="flex items-center justify-between rounded-t-[34px] bg-brand-deep px-5 pb-3 pt-4 text-white">
          <span className="text-sm font-bold">BlindBag</span><span className="text-xs">19:12</span>
        </div>
        <div className="grid gap-3 p-3">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="cat-bakery relative aspect-video">
              <BagArt category="bakery" className="h-full w-full" />
              <span className="absolute left-3 top-3 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-white">Chỉ còn 2 túi</span>
            </div>
            <div className="grid gap-1 p-3 text-ink">
              <div className="flex justify-between"><span className="font-bold">Tiệm bánh Mây</span><span className="text-sm font-bold">★ 4,8</span></div>
              <span className="text-xs text-muted">Quận 3 · 1,2 km · Bánh ngọt</span>
              <div className="flex items-end justify-between"><span><s className="block text-xs text-muted">150.000₫</s><b className="text-2xl font-extrabold text-accent-text">49.000₫</b></span><b className="text-sm text-accent-text">Còn 2 túi</b></div>
              <span className="text-xs text-muted">Nhận túi 19:30 – 21:00</span>
              <span className="mt-1 rounded-xl bg-accent py-2.5 text-center text-sm font-bold text-white">Đặt giữ chỗ</span>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-white">⏰ Sắp hết giờ nhận túi <span className="ml-auto rounded bg-black/20 px-1.5 tabular-nums">09:58</span></div>
        </div>
      </div>
      <div className="absolute -right-3 -top-6 hidden rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-card sm:block" aria-hidden="true">↩ Hoàn tiền tự động<br /><span className="font-normal text-slate-500">khi quán báo hết suất</span></div>
    </div>
  );
}
