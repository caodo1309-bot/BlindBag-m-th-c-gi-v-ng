import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { COMMISSION_RATES } from '../../data/mockData.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import { selectStoreRefunds } from '../../store/selectors.js';

export default function RevenueCommissionCard({ summary }) {
  const { state, actions } = useBlindBagStore();
  const refunds = selectStoreRefunds(state, state.ui.merchantStoreId);
  const tiles = [
    { value: summary.sold, label: 'túi đã bán hôm nay' },
    { value: formatVnd(summary.gmv), label: 'GMV tạm tính' },
    { value: formatVnd(summary.commission), label: `hoa hồng nền tảng ${state.commissionRate}% (giả lập)` },
    { value: formatVnd(summary.net), label: 'quán thực nhận', gold: true },
  ];
  return (
    <>
      <h2 className="sr-only">Tổng quan nhanh</h2>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-2xl border border-white/20 bg-white/10 p-4">
            <strong className={`block text-[clamp(22px,3.4vw,34px)] font-extrabold leading-tight tabular-nums ${t.gold ? 'text-amber-300' : ''}`}>{t.value}</strong>
            <span className="text-sm text-white/90">{t.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-white/90">
        GMV chỉ tính túi đã bán và chưa hoàn tiền.{' '}
        {refunds.count > 0
          ? `Hôm nay đã hủy & hoàn ${refunds.count} đơn (${refunds.bags} túi, ${formatVnd(refunds.amount)}) — đã trừ khỏi số liệu trên.`
          : 'Hôm nay chưa có đơn nào bị hủy & hoàn tiền.'}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="font-semibold">Hoa hồng theo giai đoạn</span>
        <div role="group" aria-label="Mức hoa hồng nền tảng" className="flex flex-wrap gap-1 rounded-full bg-white/10 p-1">
          {COMMISSION_RATES.map(({ rate, label }) => (
            <button
              key={rate}
              type="button"
              aria-pressed={state.commissionRate === rate}
              onClick={() => actions.setCommission(rate)}
              className={`min-h-[44px] rounded-full px-4 font-semibold ${state.commissionRate === rate ? 'bg-white text-[#0F766E]' : 'text-white/85'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
