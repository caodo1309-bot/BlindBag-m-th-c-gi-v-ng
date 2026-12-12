import { Leaf, PiggyBank, ShoppingBag } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { CO2_PER_BAG_KG, STORES } from '../../data/mockData.js';
import { formatNumber, formatVnd } from '../../utils/timeAndFormat.js';
import { findBag, selectImpact } from '../../store/selectors.js';
import Container from '../common/Container.jsx';

export default function ImpactTab() {
  const { state } = useBlindBagStore();
  const { done, bags, paid, original, saved, co2 } = selectImpact(state);
  const paidPct = original ? (paid / original) * 100 : 0;

  const kpis = [
    { Icon: ShoppingBag, value: bags, label: 'túi đã nhận thành công' },
    { Icon: PiggyBank, value: formatVnd(saved), label: 'tiền tiết kiệm ước tính', gold: true },
    { Icon: Leaf, value: `${formatNumber(co2)} kg`, label: 'CO₂e giảm ước tính' },
  ];

  return (
    <>
      <Container className="bg-brand py-7 text-white md:py-9">
        <h1 className="text-[clamp(28px,4.4vw,44px)] font-extrabold leading-[1.08]">
          {bags ? `Bạn đã giải cứu ${bags} túi thực phẩm` : 'Chưa có túi nào được giải cứu'}
        </h1>
        <p className="mt-2 text-white/90">Tự động tính từ các đơn đã hoàn tất (đã nhận tại quầy).</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {kpis.map(({ Icon, value, label, gold }) => (
            <div key={label} className="rounded-2xl border border-white/20 bg-white/10 p-4">
              <Icon size={22} aria-hidden="true" className="mb-2 opacity-90" />
              <strong className={`block text-[clamp(28px,4vw,40px)] font-extrabold leading-tight tabular-nums ${gold ? 'text-amber-300' : ''}`}>{value}</strong>
              <span className="text-sm text-white/90">{label}</span>
            </div>
          ))}
        </div>
      </Container>

      <Container className="py-7" innerClassName="max-w-[820px]">
        <h2 className="text-xl font-bold">Bạn chỉ trả {formatNumber(paidPct, 0)}% giá gốc</h2>
        <div className="my-4 grid gap-3">
          {[
            { label: 'Giá gốc', value: original, pct: 100, cls: 'bg-slate-500' },
            { label: 'Bạn đã trả', value: paid, pct: Math.max(paidPct, 24), cls: 'bg-accent' },
          ].map((r) => (
            <div key={r.label} className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3">
              <span className="text-sm font-semibold">{r.label}</span>
              <div className="h-9 rounded-lg bg-line">
                <div className={`flex h-full items-center justify-end rounded-lg px-2.5 text-sm font-semibold text-white ${r.cls}`} style={{ width: `${r.pct}%` }}>{formatVnd(r.value)}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="rounded-xl bg-surface2 px-4 py-3 text-sm text-muted">
          Lưu ý: đây là số liệu ước tính minh họa. Tiền tiết kiệm = giá gốc − giá giờ vàng; CO₂e tính theo hệ số giả định {formatNumber(CO2_PER_BAG_KG)} kg mỗi túi, không phải số đo thực tế.
        </p>

        <h2 className="mb-3 mt-7 text-xl font-bold">Các túi đã nhận</h2>
        {done.length ? (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {done.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div>
                  <strong>{STORES[o.storeId].name}</strong> · {findBag(state, o.bagId).name} × {o.qty}
                  <div className="text-sm text-muted">{o.closedAt}</div>
                </div>
                <span className="whitespace-nowrap font-bold text-brand-text">−{formatVnd((o.originalPrice - o.unitPrice) * o.qty)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Nhận túi đầu tiên để bắt đầu tính tác động.</p>
        )}
      </Container>
    </>
  );
}
