import { Store } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { STORES } from '../../data/mockData.js';
import { selectStoreSummary } from '../../store/selectors.js';
import DemoLink from './DemoLink.jsx';
import SignupForm from './SignupForm.jsx';

/** Khối dành cho cửa hàng: lợi ích, số liệu MyStore lấy từ state chung, nút mở Demo · Cửa hàng, biểu mẫu đăng ký. */
export default function MerchantPitch() {
  const { state } = useBlindBagStore();
  const storeId = state.ui.merchantStoreId in STORES ? state.ui.merchantStoreId : 'may';
  const summary = selectStoreSummary(state, storeId);
  const left = summary.bags.reduce((s, b) => s + Math.max(0, b.qty), 0);
  const pending = state.orders.filter((o) => o.status === 'pending' && summary.bags.some((b) => b.id === o.bagId)).length;
  const items = [
    ['Suất túi trong một màn hình', 'Tăng giảm số túi, đổi khung giờ nhận, báo hết hàng chỉ một chạm.'],
    ['Lịch bán định kỳ', 'Bật tắt tự mở bán theo từng ngày từ Thứ 2 đến Chủ nhật.'],
    ['Hết suất vẫn giữ uy tín', 'Hệ thống hủy và hoàn tiền cho khách tự động, báo rõ lý do.'],
    ['Hoa hồng tăng dần', 'Dự kiến 0% khi ra mắt, sau đó 15% và 25%; GMV và thực nhận hiện ngay.'],
  ];
  return (
    <section id="danh-cho-cua-hang" className="band scroll-mt-20 bg-brand-deep py-14 text-white" aria-labelledby="lp-mer-title">
      <div className="container-app grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <h2 id="lp-mer-title" className="text-[clamp(26px,3.4vw,38px)] font-extrabold leading-tight">Dành cho tiệm bánh, quán cà phê và nhà hàng</h2>
          <p className="mt-2 max-w-[60ch] text-white/85">Biến món còn dư cuối ngày thành doanh thu và khách quen mới, thay vì bỏ đi. Mọi thứ quản lý trong MyStore.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {items.map(([t, d]) => (
              <li key={t} className="rounded-2xl bg-white/10 p-4"><h3 className="font-bold">{t}</h3><p className="text-white/80">{d}</p></li>
            ))}
          </ul>
          <div className="mt-6 rounded-2xl border border-white/20 p-5">
            <p className="flex items-center gap-2 text-sm font-semibold text-white/80"><Store size={16} aria-hidden="true" />MyStore demo · {STORES[storeId].name} · hôm nay</p>
            <dl className="mt-3 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white/10 p-2"><dt className="text-xs text-white/75">Túi còn</dt><dd className="text-2xl font-extrabold">{left}</dd></div>
              <div className="rounded-xl bg-white/10 p-2"><dt className="text-xs text-white/75">Đơn chờ nhận</dt><dd className="text-2xl font-extrabold">{pending}</dd></div>
              <div className="rounded-xl bg-white/10 p-2"><dt className="text-xs text-white/75">Đã bán</dt><dd className="text-2xl font-extrabold">{summary.sold}</dd></div>
            </dl>
            <p className="mt-4 text-white/85">Mở Demo ở phân hệ <span className="rounded bg-white/15 px-1.5 font-semibold">Cửa hàng (MyStore)</span> để chỉnh số túi, báo hết suất và xem hoàn tiền giả lập. Trong Demo, nút chuyển Khách hàng ⇄ MyStore nằm trên thanh trên cùng.</p>
            <DemoLink route={{ mode: 'merchant' }} className="btn-primary mt-4">Xem giao diện Cửa hàng</DemoLink>
          </div>
        </div>
        <SignupForm />
      </div>
    </section>
  );
}
