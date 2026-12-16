import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Info, Loader2, QrCode, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useWallet } from '../../hooks/useWallet.js';
import { useModal } from '../../hooks/useModal.js';
import { WALLET_LIMITS, WALLET_SCOPE_NOTE } from '../../store/walletLedger.js';
import { newIdempotencyKey } from '../../utils/walletErrors.js';
import { formatVnd } from '../../utils/timeAndFormat.js';

const PRESETS = [50000, 100000, 200000, 500000];

/**
 * Mã QR MINH HỌA (không quét được để chuyển tiền): bản demo không có tài khoản nhận thật.
 * Khi nối PayOS, thay bằng ảnh/chuỗi `qrCode` PayOS trả về cho link thanh toán.
 */
function DemoQr({ seed }) {
  const N = 25;
  const cells = useMemo(() => {
    let h = 2166136261;
    for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const finder = (x, y) => [[0, 0], [N - 7, 0], [0, N - 7]].some(([fx, fy]) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7);
    const out = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (finder(x, y)) continue;
        h = Math.imul(h ^ (x * 31 + y), 2654435761) >>> 0;
        if (h % 100 < 46) out.push([x, y]);
      }
    }
    return out;
  }, [seed]);
  const Finder = ({ x, y }) => (
    <g>
      <rect x={x} y={y} width="7" height="7" fill="currentColor" />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" fill="currentColor" />
    </g>
  );
  return (
    <svg viewBox={`-1 -1 ${N + 2} ${N + 2}`} className="h-40 w-40 rounded-xl bg-white p-1 text-slate-900" role="img" aria-label="Mã QR minh họa, không dùng để chuyển tiền">
      <rect x="-1" y="-1" width={N + 2} height={N + 2} fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />)}
      <Finder x={0} y={0} /><Finder x={N - 7} y={0} /><Finder x={0} y={N - 7} />
    </svg>
  );
}

function CopyField({ label, value, display }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-surface2 px-3 py-2">
      <div>
        <dt className="text-[13px] text-muted">{label}</dt>
        <dd className="font-bold tracking-wide">{display ?? value}</dd>
      </div>
      <button type="button" onClick={copy} className="btn-ghost btn-sm shrink-0" aria-label={`Sao chép ${label}`}>
        {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
        {copied ? 'Đã chép' : 'Chép'}
      </button>
    </div>
  );
}

/** Khung nạp tiền: chọn số tiền → hiển thị VietQR + nội dung chuyển khoản định danh "NAP <mã ví>". */
export default function TopUpSheet({ suggested = 100000, onClose, onDone }) {
  const { toast } = useBlindBagStore();
  const { customer, simulateTopupWebhook, busy } = useWallet();
  const closeRef = useModal(onClose);
  const [amount, setAmount] = useState(Math.max(WALLET_LIMITS.minTopup, suggested));
  const [error, setError] = useState(null);
  // Mỗi lần chuyển khoản có 1 mã giao dịch ngân hàng: đổi số tiền = lần chuyển mới; bấm lại giữ nguyên mã → không cộng 2 lần.
  const ref = useRef(newIdempotencyKey('FT'));
  useEffect(() => { ref.current = newIdempotencyKey('FT'); }, [amount]);

  const content = `NAP ${customer.code}`;
  const valid = Number.isInteger(amount) && amount >= WALLET_LIMITS.minTopup && amount <= WALLET_LIMITS.maxTopup;

  const confirm = async () => {
    setError(null);
    try {
      const r = await simulateTopupWebhook({ amount, ref: ref.current });
      toast(r.replayed ? 'Giao dịch này đã được cộng vào ví trước đó — không cộng lần 2.' : `Đã nạp ${formatVnd(amount)} vào Ví BlindBag.`);
      onDone?.(amount);
      onClose();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="topup-title" className="absolute inset-x-0 bottom-0 max-h-[92%] overflow-y-auto rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-l-3xl md:rounded-tr-none">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
          <h2 id="topup-title" className="text-xl font-bold">Nạp tiền vào Ví BlindBag</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="grid h-11 w-11 place-items-center rounded-full bg-surface2">
            <X size={22} />
          </button>
        </div>

        <div className="sheet-safe-bottom grid gap-4 px-5 pt-4">
          <p className="text-muted">Số dư hiện tại: <b className="text-ink">{formatVnd(customer.available)}</b></p>
          <p className="text-sm text-muted">{WALLET_SCOPE_NOTE}.</p>

          <fieldset>
            <legend className="mb-2 font-bold">Số tiền nạp</legend>
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((v) => (
                <button key={v} type="button" aria-pressed={amount === v} onClick={() => setAmount(v)}
                  className={`min-h-[44px] rounded-xl border text-[15px] font-semibold ${amount === v ? 'border-brand-text bg-brand-soft text-brand-text' : 'border-line'}`}>
                  {v / 1000}k
                </button>
              ))}
            </div>
            <label className="mt-2 grid gap-1 text-sm font-semibold">
              Hoặc nhập số tiền (đồng)
              <input
                className="field tabular-nums" inputMode="numeric" autoComplete="off"
                value={amount ? amount.toLocaleString('vi-VN') : ''}
                onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '').slice(0, 9)) || 0)}
              />
            </label>
            {!valid && <p className="mt-1 text-sm font-semibold text-danger-text">Nạp từ {formatVnd(WALLET_LIMITS.minTopup)} đến {formatVnd(WALLET_LIMITS.maxTopup)} mỗi lần.</p>}
          </fieldset>

          <div className="grid gap-3 rounded-2xl border border-line p-4">
            <h3 className="flex items-center gap-2 font-bold"><QrCode size={18} aria-hidden="true" />Quét VietQR bằng app ngân hàng</h3>
            <div className="flex flex-wrap items-center gap-4">
              <DemoQr seed={`${content}|${amount}`} />
              <dl className="grid min-w-[180px] flex-1 gap-2">
                <CopyField label="Số tiền" value={String(amount)} display={formatVnd(amount)} />
                <CopyField label="Nội dung chuyển khoản (bắt buộc)" value={content} />
              </dl>
            </div>
            <p className="text-sm text-muted">
              Giữ nguyên nội dung <b>{content}</b> — đây là mã định danh ví của bạn. Khi ngân hàng báo có, PayOS gọi webhook và tiền vào ví tự động sau vài giây.
            </p>
          </div>

          <p className="flex gap-2 rounded-xl bg-accent-soft px-4 py-3 text-sm">
            <Info size={18} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
            <span>Bản demo không nhận tiền thật: mã QR ở trên chỉ để minh họa, <b>đừng chuyển khoản</b>. Bấm nút dưới để giả lập ngân hàng báo đã nhận tiền.</span>
          </p>

          {error && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 font-semibold text-danger-text">{error}</p>}

          <button type="button" className="btn-primary" disabled={!valid || busy === 'topup'} onClick={confirm}>
            {busy === 'topup' ? <><Loader2 size={18} className="animate-spin" aria-hidden="true" />Đang chờ ngân hàng xác nhận…</> : `Giả lập: ngân hàng đã nhận ${formatVnd(amount)}`}
          </button>
        </div>
      </section>
    </div>
  );
}
