import { Clock, MapPin, Navigation, Star } from 'lucide-react';
import BagArt from '../common/BagArt.jsx';

/**
 * Mockup giao diện ứng dụng (HTML + SVG, không tải ảnh): thẻ túi giờ vàng với giá gốc / giá giờ vàng,
 * khung giờ nhận và nút chỉ đường. Nội dung là ví dụ minh họa, có ghi rõ trong mô tả cho trình đọc màn hình.
 */
export default function PhoneMockup() {
  return (
    <figure className="relative mx-auto w-full max-w-[340px]" aria-label="Ví dụ minh họa màn hình BlindBag: túi bánh cuối ngày của một tiệm bánh, giá giờ vàng 49.000đ thay vì 120.000đ, nhận 19:30 – 21:00, có nút chỉ đường">
      <div className="rounded-[44px] border-[10px] border-slate-900 bg-slate-50 shadow-2xl" aria-hidden="true">
        <div className="flex items-center justify-between rounded-t-[34px] bg-[#134E4A] px-5 pb-3 pt-4 text-white">
          <span className="text-sm font-bold">BlindBag</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold"><MapPin size={11} />Gần tôi · 2 km</span>
        </div>
        <div className="grid gap-3 p-3 text-slate-900">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="cat-bakery relative aspect-[16/9]">
              <BagArt category="bakery" className="h-full w-full" />
              <span className="absolute left-3 top-3 rounded-full bg-[#EA580C] px-2.5 py-1 text-xs font-bold text-white">Giảm 59%</span>
              <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2 py-1 text-xs font-bold">Còn 3 túi</span>
            </div>
            <div className="grid gap-1.5 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">Túi bánh cuối ngày</span>
                <span className="inline-flex items-center gap-0.5 text-sm font-bold"><Star size={13} className="fill-amber-400 text-amber-400" />4,8</span>
              </div>
              <span className="text-xs text-slate-600">Tiệm bánh · 0,8 km · Chứa sữa, có thể có trứng</span>
              <div className="flex items-end justify-between">
                <span><s className="block text-xs text-slate-500">120.000đ</s><b className="text-2xl font-extrabold text-[#C2410C]">49.000đ</b></span>
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-1 text-xs font-bold text-amber-900"><Clock size={12} />19:30 – 21:00</span>
              </div>
              <div className="mt-1 grid grid-cols-[1fr_auto] gap-2">
                <span className="rounded-xl bg-[#EA580C] py-2.5 text-center text-sm font-bold text-white">Đặt giữ chỗ</span>
                <span className="inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 text-sm font-bold text-[#134E4A]"><Navigation size={14} />Chỉ đường</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#134E4A] px-3 py-2 text-sm font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-amber-400" />Đơn BB-1042 · nhận trước 21:00
          </div>
        </div>
      </div>
      <figcaption className="absolute -right-4 -top-8 hidden rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-card sm:block">
        ↩ Hết suất? Hoàn tiền tự động<span className="block font-normal text-slate-600">về Ví BlindBag</span>
      </figcaption>
    </figure>
  );
}
