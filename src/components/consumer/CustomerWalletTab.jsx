import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, PlusCircle, ShieldCheck, ShoppingBag, Undo2, Wallet, Zap } from 'lucide-react';
import { useWallet } from '../../hooks/useWallet.js';
import { TXN_LABEL, WALLET_SCOPE_NOTE } from '../../store/walletLedger.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import Container from '../common/Container.jsx';
import TopUpSheet from './TopUpSheet.jsx';

const FILTERS = [
  { id: 'all', label: 'Tất cả', types: null },
  { id: 'topup', label: 'Nạp tiền', types: ['topup'] },
  { id: 'payment', label: 'Thanh toán túi', types: ['order_payment'] },
  { id: 'refund', label: 'Hoàn tiền', types: ['order_refund'] },
];

const TXN_ICON = {
  topup: { Icon: ArrowDownLeft, tone: 'bg-brand-soft text-ok' },
  order_payment: { Icon: ShoppingBag, tone: 'bg-accent-soft text-accent-text' },
  order_refund: { Icon: Undo2, tone: 'bg-brand-soft text-brand-text' },
};

const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatVnd(Math.abs(n))}`;

export default function CustomerWalletTab() {
  const { customer, customerTxns } = useWallet();
  const [filter, setFilter] = useState('all');
  const [topUpOpen, setTopUpOpen] = useState(false);

  const types = FILTERS.find((f) => f.id === filter).types;
  const list = types ? customerTxns.filter((t) => types.includes(t.type)) : customerTxns;
  const total = (type) => customerTxns.filter((t) => t.type === type).reduce((s, t) => s + Math.abs(t.dAvail), 0);
  const stats = [
    { label: 'Tổng đã nạp', value: total('topup') },
    { label: 'Đã thanh toán túi', value: total('order_payment') },
    { label: 'Đã được hoàn', value: total('order_refund') },
  ];

  return (
    <Container className="py-6 md:py-8" innerClassName="max-w-[820px]">
      <h1 className="text-[clamp(28px,4vw,40px)] font-extrabold leading-tight">Ví BlindBag</h1>
      <p className="text-muted" data-testid="wallet-scope">{WALLET_SCOPE_NOTE}.</p>

      <section aria-labelledby="wallet-balance" className="mt-4 overflow-hidden rounded-3xl bg-brand p-5 text-white shadow-card md:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="wallet-balance" className="flex items-center gap-2 text-white/90"><Wallet size={18} aria-hidden="true" />Số dư khả dụng</h2>
            <strong className="block text-[clamp(34px,7vw,48px)] font-extrabold leading-tight tabular-nums" data-testid="wallet-available">{formatVnd(customer.available)}</strong>
            <p className="text-sm text-white/85">Mã ví: <b className="tracking-wider">{customer.code}</b>{customer.status === 'frozen' && ' · Ví đang tạm khóa'}</p>
          </div>
          <button type="button" className="btn bg-gold text-[#3b2300] hover:bg-amber-300" onClick={() => setTopUpOpen(true)}>
            <PlusCircle size={20} aria-hidden="true" />Nạp tiền vào ví
          </button>
        </div>
        <ul className="mt-4 grid gap-2 text-sm text-white/90 sm:grid-cols-3">
          <li className="flex gap-2"><Zap size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />Trả tiền giữ chỗ túi thực phẩm tại quán đối tác trong 1 chạm</li>
          <li className="flex gap-2"><Undo2 size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />Quán hết suất → hoàn 100% về ví ngay lập tức</li>
          <li className="flex gap-2"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />Mọi biến động đều ghi sổ, không thể sửa xóa</li>
        </ul>
        <p className="mt-3 border-t border-white/20 pt-3 text-[13px] text-white/85">Số dư là tiền Việt Nam đồng bạn đã nạp hoặc được hoàn, không phải tiền ảo hay vật phẩm số; không dùng để mua nội dung, tính năng trong ứng dụng.</p>
      </section>

      <dl className="mt-4 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-surface px-3 py-3">
            <dt className="text-[13px] text-muted">{s.label}</dt>
            <dd className="font-bold tabular-nums">{formatVnd(s.value)}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mb-3 mt-7 text-xl font-bold">Lịch sử giao dịch</h2>
      <div role="group" aria-label="Lọc giao dịch" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {FILTERS.map((f) => {
          const count = f.types ? customerTxns.filter((t) => f.types.includes(t.type)).length : customerTxns.length;
          return (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}
              className={`chip ${filter === f.id ? 'border-brand-text bg-brand-soft font-bold text-brand-text' : ''}`}>
              {f.label}<span className="text-sm text-muted">{count}</span>
            </button>
          );
        })}
      </div>

      {list.length ? (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {list.map((t) => {
            const { Icon, tone } = TXN_ICON[t.type] ?? { Icon: ArrowUpRight, tone: 'bg-surface2 text-muted' };
            return (
              <li key={t.id} className="flex items-start gap-3 px-4 py-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${tone}`}><Icon size={18} aria-hidden="true" /></span>
                <div className="flex-1">
                  <p className="font-semibold">{TXN_LABEL[t.type]}</p>
                  <p className="text-sm text-muted">{t.note}</p>
                  <p className="text-[13px] text-muted">{t.at} · {t.id}</p>
                </div>
                <div className="text-right">
                  <b className={`block tabular-nums ${t.dAvail > 0 ? 'text-ok' : 'text-ink'}`}>{signed(t.dAvail)}</b>
                  <span className="text-[13px] text-muted tabular-nums">Số dư {formatVnd(t.availableAfter)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-muted">Chưa có giao dịch nào trong mục này.</p>
      )}

      {topUpOpen && <TopUpSheet onClose={() => setTopUpOpen(false)} />}
    </Container>
  );
}
