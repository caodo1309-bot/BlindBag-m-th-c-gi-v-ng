import { useRef, useState } from 'react';
import { Banknote, Building2, CheckCircle2, Clock, Landmark, Loader2, Lock, PenLine, ShieldCheck, Wallet, X, XCircle } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useWallet } from '../../hooks/useWallet.js';
import { useModal } from '../../hooks/useModal.js';
import { BANKS, TXN_LABEL, WALLET_LIMITS, orderMoney } from '../../store/walletLedger.js';
import { findBag } from '../../store/selectors.js';
import { newIdempotencyKey } from '../../utils/walletErrors.js';
import { formatVnd } from '../../utils/timeAndFormat.js';

const SETTLEMENT = {
  escrow: { label: 'Chờ giao túi', tone: 'bg-accent-soft text-accent-text', Icon: Clock },
  settled: { label: 'Đã đối soát', tone: 'bg-brand-soft text-ok', Icon: CheckCircle2 },
  reversed: { label: 'Đã hoàn cho khách', tone: 'bg-danger-soft text-danger-text', Icon: XCircle },
};
const PAYOUT_STATUS = {
  pending: { label: 'Chờ Admin duyệt', tone: 'bg-accent-soft text-accent-text' },
  paid: { label: 'Đã chuyển khoản', tone: 'bg-brand-soft text-ok' },
  rejected: { label: 'Bị từ chối · đã hoàn số dư', tone: 'bg-danger-soft text-danger-text' },
};
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatVnd(Math.abs(n))}`;
const maskAccount = (n) => `••${n.slice(-4)}`;

function Badge({ tone, children }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-bold ${tone}`}>{children}</span>;
}

/** Form cài đặt tài khoản ngân hàng nhận tiền (upsert_merchant_bank_account). */
function BankForm({ storeId, bank, onDone }) {
  const { saveBankAccount, busy } = useWallet();
  const { toast } = useBlindBagStore();
  const [form, setForm] = useState({ bin: bank?.bin ?? '', accountNumber: bank?.accountNumber ?? '', accountHolder: bank?.accountHolder ?? '' });
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const saved = await saveBankAccount(storeId, form);
      toast(`Đã lưu tài khoản nhận tiền ${saved.bankName} ${maskAccount(saved.accountNumber)}.`);
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <label className="grid gap-1 text-sm font-semibold">
        Ngân hàng
        <select className="field" value={form.bin} onChange={set('bin')} required>
          <option value="">Chọn ngân hàng…</option>
          {BANKS.map((b) => <option key={b.bin} value={b.bin}>{b.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Số tài khoản
        <input className="field tabular-nums" inputMode="numeric" autoComplete="off" value={form.accountNumber} onChange={set('accountNumber')} placeholder="Ví dụ: 0071001234567" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Chủ tài khoản
        <input className="field uppercase" autoComplete="off" value={form.accountHolder} onChange={set('accountHolder')} placeholder="NGUYEN VAN A" />
        <span className="font-normal text-muted">Tự chuyển thành IN HOA, KHÔNG DẤU như trên thẻ ngân hàng.</span>
      </label>
      {error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 font-semibold text-danger-text">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary" disabled={busy === 'bank'}>
          {busy === 'bank' ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" />Đang lưu…</> : 'Lưu tài khoản nhận tiền'}
        </button>
        {bank && <button type="button" className="btn-ghost" onClick={onDone}>Hủy</button>}
      </div>
    </form>
  );
}

/** Modal tạo lệnh rút (request_merchant_payout): trừ ngay số dư khả dụng, chờ Admin duyệt. */
function PayoutModal({ storeId, wallet, onClose }) {
  const { requestPayout, busy } = useWallet();
  const { toast } = useBlindBagStore();
  const closeRef = useModal(onClose);
  const [amount, setAmount] = useState(wallet.available);
  const [error, setError] = useState(null);
  const key = useRef(newIdempotencyKey('RUT')); // gửi lại sau lỗi mạng vẫn chỉ tạo 1 lệnh
  const tooLow = amount < WALLET_LIMITS.minPayout;
  const tooHigh = amount > wallet.available;

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const r = await requestPayout({ storeId, amount, key: key.current });
      toast(r.replayed ? `Lệnh ${r.payoutId} đã được tạo trước đó.` : `Đã tạo lệnh rút ${r.payoutId}: ${formatVnd(amount)}, chờ Admin duyệt chuyển khoản.`);
      onClose();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="payout-title" className="absolute inset-x-0 bottom-0 max-h-[92%] overflow-y-auto rounded-t-3xl bg-surface shadow-2xl md:inset-auto md:left-1/2 md:top-1/2 md:w-[440px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl">
        <form onSubmit={submit} className="sheet-safe-bottom grid gap-4 px-5 pt-4" noValidate>
          <div className="flex items-center justify-between gap-3">
            <h2 id="payout-title" className="text-xl font-bold">Rút tiền về ngân hàng</h2>
            <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="grid h-11 w-11 place-items-center rounded-full bg-surface2"><X size={22} /></button>
          </div>
          <p className="rounded-xl bg-surface2 px-3 py-2">Số dư khả dụng có thể rút: <b className="tabular-nums">{formatVnd(wallet.available)}</b></p>
          <label className="grid gap-1 font-semibold">
            Số tiền rút (đồng)
            <input
              className="field tabular-nums text-lg" inputMode="numeric" autoComplete="off"
              value={amount ? amount.toLocaleString('vi-VN') : ''}
              onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '').slice(0, 10)) || 0)}
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-muted">Tối thiểu {formatVnd(WALLET_LIMITS.minPayout)} / lệnh</span>
            <button type="button" className="font-semibold text-brand-text underline" onClick={() => setAmount(wallet.available)}>Rút toàn bộ</button>
          </div>
          {(tooLow || tooHigh) && amount > 0 && (
            <p className="text-sm font-semibold text-danger-text">{tooHigh ? 'Vượt quá số dư khả dụng.' : `Số tiền rút tối thiểu ${formatVnd(WALLET_LIMITS.minPayout)}.`}</p>
          )}
          <div className="rounded-xl border border-line px-3 py-2">
            <p className="text-[13px] text-muted">Chuyển về</p>
            <p className="font-semibold">{wallet.bank.bankName} · {wallet.bank.accountNumber}</p>
            <p className="text-sm">{wallet.bank.accountHolder}</p>
          </div>
          <p className="flex gap-2 text-sm text-muted"><Lock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Số tiền bị trừ khỏi số dư khả dụng ngay khi tạo lệnh. Nếu Admin từ chối, tiền được hoàn lại vào ví.</p>
          {error && <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 font-semibold text-danger-text">{error}</p>}
          <button type="submit" className="btn-primary" disabled={tooLow || tooHigh || busy === 'payout'}>
            {busy === 'payout' ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" />Đang tạo lệnh…</> : `Gửi lệnh rút ${formatVnd(amount)}`}
          </button>
        </form>
      </section>
    </div>
  );
}

function PayoutHistory({ payouts }) {
  const { reviewPayout, busy } = useWallet();
  const { toast } = useBlindBagStore();
  if (!payouts.length) return <p className="text-muted">Chưa có lệnh rút nào.</p>;

  const review = async (p, approve) => {
    try {
      await reviewPayout({
        payoutId: p.id, approve,
        note: approve ? 'Đã chuyển khoản' : 'Thông tin tài khoản chưa khớp (giả lập)',
        bankRef: approve ? `FT${Date.now().toString().slice(-10)}` : null,
      });
      toast(approve ? `Admin đã chuyển ${formatVnd(p.amount)} cho lệnh ${p.id} (giả lập).` : `Admin từ chối lệnh ${p.id}: đã hoàn ${formatVnd(p.amount)} vào số dư khả dụng.`);
    } catch (err) {
      toast(err.message);
    }
  };

  return (
    <ul className="divide-y divide-line">
      {payouts.map((p) => {
        const st = PAYOUT_STATUS[p.status];
        const working = busy === `review:${p.id}`;
        return (
          <li key={p.id} className="grid gap-2 py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <strong>{p.id}</strong> · <b className="tabular-nums">{formatVnd(p.amount)}</b>
                <p className="text-sm text-muted">{p.bank.bankName} {maskAccount(p.bank.accountNumber)} · tạo {p.createdAt}</p>
                {p.status === 'paid' && <p className="text-sm text-muted">Mã giao dịch ngân hàng: {p.bankRef} · {p.reviewedAt}</p>}
                {p.status === 'rejected' && <p className="text-sm text-danger-text">Lý do: {p.reviewNote} · {p.reviewedAt}</p>}
              </div>
              <Badge tone={st.tone}>{st.label}</Badge>
            </div>
            {p.status === 'pending' && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-surface2 px-3 py-2">
                <span className="text-[13px] font-semibold text-muted">Bảng Admin (giả lập):</span>
                <button type="button" className="btn-secondary btn-sm" disabled={working} onClick={() => review(p, true)}>Duyệt · đã chuyển khoản</button>
                <button type="button" className="btn-danger btn-sm" disabled={working} onClick={() => review(p, false)}>Từ chối</button>
                {working && <Loader2 size={18} className="animate-spin text-muted" aria-label="Đang xử lý" />}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default function MerchantWalletPanel({ storeId }) {
  const { state } = useBlindBagStore();
  const { storeWallet } = useWallet();
  const wallet = storeWallet(storeId);
  const [editingBank, setEditingBank] = useState(false);
  const [payoutOpen, setPayoutOpen] = useState(false);

  const orders = state.orders.filter((o) => o.storeId === storeId && o.settlement);
  const escrowCount = orders.filter((o) => o.settlement === 'escrow').length;
  const canWithdraw = wallet.bank && wallet.available >= WALLET_LIMITS.minPayout && wallet.status !== 'frozen';

  return (
    <section aria-labelledby="mw-title" className="grid gap-5">
      <div>
        <h2 id="mw-title" className="flex items-center gap-2 text-xl font-bold"><Wallet size={22} aria-hidden="true" />Ví cửa hàng</h2>
        <p className="flex gap-1.5 text-muted"><ShieldCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />Tạm giữ an toàn: doanh thu chỉ rút được sau khi khách nhận túi, hoặc quá giờ nhận {WALLET_LIMITS.settleGraceMin} phút mà không có khiếu nại.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border-2 border-brand-text bg-brand-soft p-4">
          <p className="font-semibold text-brand-text">Số dư khả dụng có thể rút</p>
          <strong className="block text-[clamp(28px,4vw,36px)] font-extrabold tabular-nums" data-testid="merchant-available">{formatVnd(wallet.available)}</strong>
          <button type="button" className="btn-primary mt-2 w-full" disabled={!canWithdraw} onClick={() => setPayoutOpen(true)}>
            <Banknote size={18} aria-hidden="true" />Rút tiền về ngân hàng
          </button>
          {!canWithdraw && (
            <p className="mt-1.5 text-sm text-muted">
              {!wallet.bank ? 'Cài đặt tài khoản ngân hàng bên dưới để rút tiền.' : `Cần tối thiểu ${formatVnd(WALLET_LIMITS.minPayout)} để tạo lệnh rút.`}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="font-semibold text-accent-text">Doanh thu đang chờ giao túi</p>
          <strong className="block text-[clamp(28px,4vw,36px)] font-extrabold tabular-nums" data-testid="merchant-pending">{formatVnd(wallet.pending)}</strong>
          <p className="text-sm text-muted">{escrowCount} đơn đã thanh toán, chờ khách nhận túi. Đơn bị hủy trước khi giao sẽ trừ khỏi khoản này.</p>
        </div>
      </div>

      <div className="panel p-4">
        <h3 className="mb-2 font-bold">Chi tiết từng đơn</h3>
        {orders.length ? (
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-[13px] text-muted">
                <tr className="border-b border-line">
                  <th className="py-2 pr-2 font-semibold">Mã đơn</th>
                  <th className="py-2 pr-2 font-semibold">Túi</th>
                  <th className="py-2 pr-2 text-right font-semibold">Giá bán</th>
                  <th className="py-2 pr-2 text-right font-semibold">Phí nền tảng</th>
                  <th className="py-2 pr-2 text-right font-semibold">Thực nhận</th>
                  <th className="py-2 font-semibold">Trạng thái tiền</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => {
                  const m = orderMoney(o, state.commissionRate);
                  const st = SETTLEMENT[o.settlement] ?? SETTLEMENT.escrow;
                  return (
                    <tr key={o.id} className="border-b border-line last:border-0">
                      <td className="py-2 pr-2 font-semibold">{o.id}</td>
                      <td className="py-2 pr-2">{findBag(state, o.bagId).name} × {o.qty}</td>
                      <td className="py-2 pr-2 text-right tabular-nums">{formatVnd(m.gross)}</td>
                      <td className="py-2 pr-2 text-right tabular-nums text-muted">−{formatVnd(m.fee)} <span className="text-[12px]">({m.rate}%)</span></td>
                      <td className="py-2 pr-2 text-right font-bold tabular-nums">{formatVnd(m.net)}</td>
                      <td className="py-2"><Badge tone={st.tone}><st.Icon size={13} aria-hidden="true" />{st.label}{o.settledBy === 'auto' ? ' (tự động)' : ''}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <p className="text-muted">Chưa có đơn nào.</p>}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="panel p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-bold"><Landmark size={18} aria-hidden="true" />Tài khoản nhận tiền</h3>
            {wallet.bank && !editingBank && (
              <button type="button" className="btn-ghost btn-sm" onClick={() => setEditingBank(true)}><PenLine size={16} aria-hidden="true" />Sửa</button>
            )}
          </div>
          {wallet.bank && !editingBank ? (
            <div className="flex items-start gap-3 rounded-xl bg-surface2 px-3 py-3">
              <Building2 size={22} className="mt-0.5 text-brand-text" aria-hidden="true" />
              <div>
                <p className="font-semibold">{wallet.bank.bankName}</p>
                <p className="tabular-nums">{wallet.bank.accountNumber}</p>
                <p className="text-sm">{wallet.bank.accountHolder}</p>
                <p className="text-[13px] text-muted">Cập nhật {wallet.bank.updatedAt}</p>
              </div>
            </div>
          ) : (
            <BankForm storeId={storeId} bank={wallet.bank} onDone={() => setEditingBank(false)} />
          )}
        </div>

        <div className="panel p-4">
          <h3 className="mb-1 font-bold">Lịch sử rút tiền</h3>
          <PayoutHistory payouts={wallet.payouts} />
        </div>
      </div>

      <details className="panel p-4">
        <summary className="cursor-pointer font-bold">Sổ cái ví cửa hàng ({wallet.txns.length} bút toán)</summary>
        <ul className="mt-2 divide-y divide-line text-sm">
          {wallet.txns.slice(0, 30).map((t) => (
            <li key={t.id} className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2">
              <span className="min-w-[200px] flex-1"><b>{TXN_LABEL[t.type]}</b> · {t.note}<span className="block text-[13px] text-muted">{t.at} · {t.id}</span></span>
              <span className="text-right tabular-nums">
                {t.dAvail !== 0 && <span className="block">Khả dụng {signed(t.dAvail)}</span>}
                {t.dPending !== 0 && <span className="block text-muted">Chờ giao {signed(t.dPending)}</span>}
              </span>
            </li>
          ))}
        </ul>
      </details>

      {payoutOpen && <PayoutModal storeId={storeId} wallet={wallet} onClose={() => setPayoutOpen(false)} />}
    </section>
  );
}
