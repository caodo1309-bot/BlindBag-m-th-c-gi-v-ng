import { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Bell, ChevronRight, ExternalLink, FileText, Loader2, MapPin, ShieldCheck, Trash2, Wallet, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useWallet } from '../../hooks/useWallet.js';
import { useModal } from '../../hooks/useModal.js';
import { requestUserLocation, useUserLocation } from '../../hooks/useUserLocation.js';
import { WALLET_SCOPE_NOTE } from '../../store/walletLedger.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import { isNative } from '../../utils/platform.js';
import { newIdempotencyKey } from '../../utils/walletErrors.js';
import { LEGAL_LINKS } from '../../utils/legal.js';
import LegalLinks from './LegalLinks.jsx';

const LOCATION_TEXT = {
  default: 'Chưa bật · đang dùng vị trí trung tâm khu vực bạn chọn',
  locating: 'Đang lấy vị trí…',
  gps: 'Đang dùng vị trí thật của bạn',
  denied: 'Đã từ chối · bật lại trong Cài đặt của máy',
  error: 'Không lấy được vị trí, thử lại sau',
  unsupported: 'Thiết bị không hỗ trợ định vị',
  insecure: 'Cần HTTPS để định vị',
};

/**
 * Cài đặt tài khoản & Bảo mật: quyền vị trí / thông báo, trang pháp lý và Xóa vĩnh viễn tài khoản
 * (bắt buộc với App Store Guideline 5.1.1(v) và chính sách Google Play khi app có tạo tài khoản).
 * Xóa 2 bước: (1) kiểm tra điều kiện — chặn nếu còn đơn chờ nhận hoặc còn số dư; (2) gõ "XOA" để xác nhận.
 */
export default function AccountSettingsModal({ onClose }) {
  const { state, actions, toast, wipeLocalAccount } = useBlindBagStore();
  const { customer } = useWallet();
  const location = useUserLocation();
  const closeRef = useModal(onClose);
  const native = isNative();
  const [step, setStep] = useState('menu'); // menu | check | confirm | done
  const [typed, setTyped] = useState('');
  const [working, setWorking] = useState(false);
  const [pushState, setPushState] = useState(null);
  const cashoutKey = useRef(newIdempotencyKey('cashout'));

  const pendingOrders = useMemo(() => state.orders.filter((o) => o.status === 'pending'), [state.orders]);
  const hasBalance = customer.available > 0;
  const blocked = pendingOrders.length > 0 || hasBalance;
  const confirmOk = typed.trim().toUpperCase() === 'XOA';

  const enablePush = async () => {
    const { enablePushReminders } = await import('../../services/pushNotifications.js');
    const r = await enablePushReminders({ force: true });
    setPushState(r);
  };

  const cashout = () => {
    actions.cashoutCustomerBalance({ amount: customer.available, key: cashoutKey.current, bankLabel: 'tài khoản ngân hàng đã đăng ký (giả lập)' });
    cashoutKey.current = newIdempotencyKey('cashout');
    toast(`Đã gửi yêu cầu hoàn ${formatVnd(customer.available)} về ngân hàng (giả lập). Số dư ví còn 0đ.`);
  };

  const doDelete = async () => {
    if (!confirmOk || blocked || working) return;
    setWorking(true);
    try {
      // Bản thật: await deleteMyAccountRemote(session.access_token) và dừng nếu máy chủ trả lỗi.
      const { unregisterPush } = await import('../../services/pushNotifications.js');
      await unregisterPush();
    } catch { /* gỡ token thất bại không chặn việc xóa */ }
    wipeLocalAccount();
    setWorking(false);
    setStep('done');
  };

  const title = { menu: 'Cài đặt tài khoản & Bảo mật', check: 'Xóa vĩnh viễn tài khoản', confirm: 'Xác nhận xóa tài khoản', done: 'Đã xóa tài khoản' }[step];

  // Portal ra <body>: nút mở nằm trong header (chữ trắng, không cho bôi đen) — modal không thừa hưởng các kiểu đó.
  return createPortal(
    <div className="fixed inset-0 z-[60] text-ink">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="account-title" className="absolute inset-x-0 bottom-0 max-h-[92%] overflow-y-auto rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[460px] md:rounded-l-3xl md:rounded-tr-none">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
          <h2 id="account-title" className="text-xl font-bold">{title}</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface2">
            <X size={22} />
          </button>
        </div>

        <div className="sheet-safe-bottom grid gap-4 px-5 pt-4">
          {step === 'menu' && (
            <>
              <div className="flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand text-lg font-extrabold text-white" aria-hidden="true">K</span>
                <div>
                  <p className="font-bold">Khách demo</p>
                  <p className="text-sm text-muted">Mã ví {customer.code} · số dư {formatVnd(customer.available)}</p>
                </div>
              </div>

              <section aria-labelledby="perm-title" className="grid gap-2">
                <h3 id="perm-title" className="font-bold">Quyền trên thiết bị</h3>
                <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                  <MapPin size={20} className="shrink-0 text-brand-text" aria-hidden="true" />
                  <div className="flex-1">
                    <p className="font-semibold">Vị trí</p>
                    <p className="text-sm text-muted">{LOCATION_TEXT[location.status]}. Chỉ dùng để tính khoảng cách tới quán, không lưu lên máy chủ.</p>
                  </div>
                  {location.status !== 'gps' && (
                    <button type="button" className="btn-secondary btn-sm shrink-0" onClick={() => requestUserLocation({ force: true })}>Bật</button>
                  )}
                </div>
                <div className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5">
                  <Bell size={20} className="shrink-0 text-brand-text" aria-hidden="true" />
                  <div className="flex-1">
                    <p className="font-semibold">Nhắc giờ nhận túi</p>
                    <p className="text-sm text-muted">
                      {native
                        ? pushState === 'granted' ? 'Đã bật · nhắc 15 phút trước khi hết giờ nhận.' : pushState === 'denied' ? 'Đang tắt · bật lại trong Cài đặt của máy.' : 'Thông báo đẩy 15 phút trước khi hết giờ nhận túi.'
                        : 'Trên web, nhắc hiển thị trong chuông thông báo. Thông báo đẩy có trong app Android/iOS.'}
                    </p>
                  </div>
                  {native && pushState !== 'granted' && (
                    <button type="button" className="btn-secondary btn-sm shrink-0" onClick={enablePush}>Bật</button>
                  )}
                </div>
              </section>

              <section aria-labelledby="legal-title" className="grid gap-1">
                <h3 id="legal-title" className="flex items-center gap-2 font-bold"><FileText size={18} aria-hidden="true" />Pháp lý</h3>
                <LegalLinks />
                <p className="flex gap-2 text-sm text-muted"><Wallet size={16} className="mt-0.5 shrink-0" aria-hidden="true" />Ví BlindBag: {WALLET_SCOPE_NOTE}.</p>
              </section>

              <section aria-labelledby="danger-title" className="grid gap-2 rounded-2xl border border-danger-text p-4">
                <h3 id="danger-title" className="flex items-center gap-2 font-bold text-danger-text"><ShieldCheck size={18} aria-hidden="true" />Vùng nguy hiểm</h3>
                <p className="text-sm text-muted">Xóa tài khoản sẽ xóa thông tin đăng nhập, mã thiết bị nhận thông báo và ẩn danh hồ sơ của bạn. Không thể hoàn tác.</p>
                <button type="button" className="btn-danger" onClick={() => setStep('check')}>
                  <Trash2 size={18} aria-hidden="true" />Xóa vĩnh viễn tài khoản<ChevronRight size={18} aria-hidden="true" />
                </button>
              </section>
            </>
          )}

          {step === 'check' && (
            <>
              <p className="text-muted">Bước 1/2 · Kiểm tra trước khi xóa</p>
              <ul className="grid gap-2" data-testid="delete-checks">
                <li className={`rounded-xl px-3 py-2.5 ${pendingOrders.length ? 'bg-danger-soft text-danger-text' : 'bg-brand-soft'}`}>
                  <p className="font-semibold">{pendingOrders.length ? `Còn ${pendingOrders.length} đơn đã thanh toán, chờ nhận túi` : '✓ Không còn đơn chờ nhận'}</p>
                  {pendingOrders.length > 0 && (
                    <>
                      <p className="text-sm">Hãy đến nhận túi ({pendingOrders.map((o) => o.id).join(', ')}) hoặc chờ quán xác nhận/hủy đơn. Đơn bị quán hủy được hoàn 100% về ví.</p>
                      <button type="button" className="btn-secondary btn-sm mt-2" onClick={() => { onClose(); actions.navigate({ view: 'app', mode: 'customer', tab: 'orders' }); }}>Xem Đơn của tôi</button>
                    </>
                  )}
                </li>
                <li className={`rounded-xl px-3 py-2.5 ${hasBalance ? 'bg-danger-soft text-danger-text' : 'bg-brand-soft'}`}>
                  <p className="font-semibold">{hasBalance ? `Ví còn ${formatVnd(customer.available)}` : '✓ Số dư ví bằng 0đ'}</p>
                  {hasBalance && (
                    <>
                      <p className="text-sm">Để không mất tiền của bạn: dùng số dư đặt túi, hoặc yêu cầu hoàn toàn bộ số dư về tài khoản ngân hàng trước khi xóa.</p>
                      <button type="button" className="btn-secondary btn-sm mt-2" onClick={cashout}>Hoàn {formatVnd(customer.available)} về ngân hàng (giả lập)</button>
                    </>
                  )}
                </li>
              </ul>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn-ghost" onClick={() => setStep('menu')}>Quay lại</button>
                <button type="button" className="btn-danger" disabled={blocked} onClick={() => { setTyped(''); setStep('confirm'); }}>Tiếp tục</button>
              </div>
              {blocked && <p className="text-sm text-muted" role="status">Hoàn tất các mục màu đỏ để tiếp tục.</p>}
            </>
          )}

          {step === 'confirm' && (
            <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); doDelete(); }}>
              <p className="text-muted">Bước 2/2 · Xác nhận</p>
              <div className="flex gap-2 rounded-xl bg-danger-soft px-3 py-2.5 text-danger-text">
                <AlertTriangle size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>Tài khoản, lịch sử đơn gắn với bạn, đánh giá và mã thiết bị sẽ bị xóa vĩnh viễn. Chứng từ giao dịch chỉ được giữ ở dạng ẩn danh theo quy định kế toán.</p>
              </div>
              <label className="grid gap-1.5">
                <span className="font-semibold">Gõ <b className="font-mono">XOA</b> để xác nhận</span>
                <input className="field font-mono uppercase tracking-widest" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="xoa-hint" data-selectable />
                <span id="xoa-hint" className="text-sm text-muted">Bản thật có thể yêu cầu nhập mật khẩu hoặc mã OTP thay cho bước này.</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn-ghost" onClick={() => setStep('menu')}>Hủy</button>
                <button type="submit" className="btn bg-danger-text text-white" disabled={!confirmOk || working}>
                  {working ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Trash2 size={18} aria-hidden="true" />}Xóa vĩnh viễn
                </button>
              </div>
            </form>
          )}

          {step === 'done' && (
            <>
              <p role="status">Tài khoản và toàn bộ dữ liệu BlindBag trên thiết bị này đã được xóa. Cảm ơn bạn đã cùng giải cứu thực phẩm!</p>
              <p className="text-sm text-muted">Bản demo khởi tạo lại dữ liệu mẫu như một người dùng mới.</p>
              <button type="button" className="btn-primary" onClick={onClose}>Đóng</button>
              <a href={LEGAL_LINKS[0].href} className="inline-flex items-center gap-1 text-sm text-brand-text underline">Cách chúng tôi xử lý dữ liệu sau khi xóa<ExternalLink size={14} aria-hidden="true" /></a>
            </>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
