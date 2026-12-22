import { Leaf, MapPinned, PiggyBank, ShoppingBag, Store } from 'lucide-react';
import { formatCo2, formatCount, formatDecimal } from '../../config/landing.js';

/**
 * Dải số liệu tác động. Số liệu thật truyền qua prop `metrics` (cấu hình ở index.html → BLINDBAG_CONFIG.landing.metrics).
 * Chỉ số nào chưa công bố (null) → thẻ hiện một cam kết sản phẩm có thật thay vì con số tự đặt.
 */
export default function ImpactMetrics({ metrics }) {
  const { bagsRescued, partnerStores, avgSavingPct, co2PerBagKg, asOf } = metrics;
  const cards = [
    bagsRescued !== null
      ? { icon: ShoppingBag, value: formatCount(bagsRescued), label: 'túi giờ vàng đã được giải cứu', key: 'bags' }
      : { icon: MapPinned, value: '34/34', label: 'tỉnh, thành phố mở đăng ký cửa hàng', key: 'coverage' },
    partnerStores !== null
      ? { icon: Store, value: formatCount(partnerStores), label: 'cửa hàng & siêu thị đối tác', key: 'stores' }
      : { icon: Store, value: '0đ', label: 'phí ship khi nhận tại quầy', key: 'pickup' },
    avgSavingPct !== null
      ? { icon: PiggyBank, value: `${formatDecimal(avgSavingPct)}%`, label: 'tiết kiệm trung bình so với giá gốc', key: 'saving' }
      : { icon: PiggyBank, value: '40–60%', label: 'mức giảm gợi ý cho mỗi túi', key: 'saving-target' },
    bagsRescued !== null
      ? { icon: Leaf, value: formatCo2(bagsRescued * co2PerBagKg), label: 'CO₂e ước tính tránh được', key: 'co2', est: true }
      : { icon: Leaf, value: `≈ ${formatDecimal(co2PerBagKg)} kg`, label: 'CO₂e ước tính tránh được với mỗi túi', key: 'co2-per-bag', est: true },
  ];
  return (
    <section id="chi-so-tac-dong" className="band scroll-mt-20 border-b border-line bg-surface py-12" aria-labelledby="lp-impact-title">
      <div className="container-app">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="lp-impact-title" className="text-[clamp(24px,3vw,34px)] font-extrabold leading-tight">Mỗi túi là một bữa ngon không bị bỏ đi</h2>
          {asOf && <p className="text-sm text-muted">Số liệu cập nhật đến {asOf}</p>}
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" data-testid="impact-metrics">
          {cards.map(({ icon: Icon, value, label, key, est }) => (
            <li key={key} className="rounded-2xl border border-line bg-bg p-4 sm:p-5" data-metric={key}>
              <Icon size={22} className="text-brand-text" aria-hidden="true" />
              <p className="mt-3 text-[clamp(26px,3.4vw,38px)] font-extrabold leading-none tabular-nums">{value}{est && <sup className="ml-0.5 text-base text-accent-text">*</sup>}</p>
              <p className="mt-2 text-sm font-medium text-muted">{label}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-[90ch] text-sm text-muted">
          <span className="text-accent-text">*</span> Ước tính, không phải số đo trực tiếp: CO₂e = số túi đã nhận × {formatDecimal(co2PerBagKg)} kg, hệ số trung bình cho khoảng 1 kg thực phẩm không phải bỏ đi (gồm phát thải khi sản xuất, vận chuyển và xử lý rác). Hệ số có thể điều chỉnh khi có dữ liệu cân túi thực tế.
        </p>
      </div>
    </section>
  );
}
