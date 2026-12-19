import { lazy, Suspense, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellRing, CheckCircle2, Loader2, MapPinned, Store, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useModal } from '../../hooks/useModal.js';
import { RADIUS_OPTIONS, setAreaPreference } from '../../store/areaPreference.js';
import { joinAreaWaitlist, normalizeContact } from '../../services/nationwide.js';
import BagArt from '../common/BagArt.jsx';

const MerchantApplicationForm = lazy(() => import('../common/MerchantApplicationForm.jsx'));

function ApplicationSheet({ area, onClose }) {
  const closeRef = useModal(onClose);
  return createPortal(
    <div className="fixed inset-0 z-[60] text-ink">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="apply-title" className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[480px] md:rounded-l-3xl md:rounded-tr-none">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 id="apply-title" className="text-xl font-bold">Đăng ký mở gian hàng đối tác</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface2"><X size={22} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] pt-4">
          <Suspense fallback={<p role="status" className="py-8 text-center text-muted">Đang mở biểu mẫu…</p>}>
            <MerchantApplicationForm titleId="apply-title" provinceCode={area.provinceCode} district={area.area ?? ''} />
          </Suspense>
        </div>
      </section>
    </div>,
    document.body,
  );
}

/**
 * Màn hình rỗng khi khu vực đang chọn chưa có túi giờ vàng nào:
 * "BlindBag sắp có mặt tại …" + đăng ký nhận thông báo (area_waitlist) + đăng ký mở gian hàng (điền sẵn tỉnh/thành).
 */
export default function AreaComingSoon({ area, location, onPickArea }) {
  const { toast } = useBlindBagStore();
  const [contact, setContact] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [joined, setJoined] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [applyOpen, setApplyOpen] = useState(false);
  const nextRadius = area.kind === 'near' ? RADIUS_OPTIONS.find((r) => r > area.radiusKm) : null;

  const join = async (e) => {
    e.preventDefault();
    const c = normalizeContact(contact);
    if (!c) return setError('Nhập số điện thoại di động hoặc email hợp lệ.');
    setError('');
    setSending(true);
    const gps = location?.status === 'gps';
    const r = await joinAreaWaitlist({
      provinceCode: area.provinceCode, district: area.area,
      lat: gps ? +location.lat.toFixed(3) : null, lng: gps ? +location.lng.toFixed(3) : null, // làm tròn ~100 m
      contact: c,
    });
    setSending(false);
    if (!r.ok) return setError(r.code === 'NETWORK' ? 'Mất kết nối mạng, vui lòng thử lại.' : 'Chưa gửi được, vui lòng thử lại sau.');
    setJoined(true);
    toast(`Đã ghi nhận! BlindBag sẽ báo bạn khi có quán tại ${area.placeName}.`);
  };

  return (
    <section className="mx-auto my-6 grid max-w-md justify-items-center gap-3 text-center" aria-labelledby="soon-title" data-testid="area-coming-soon">
      <BagArt category="fresh" className="w-44" />
      <h3 id="soon-title" className="text-xl font-bold">BlindBag sắp có mặt tại {area.placeName}</h3>
      <p className="text-muted">
        {area.kind === 'near'
          ? `Chưa có quán đối tác nào trong bán kính ${area.radiusKm} km quanh bạn.`
          : 'Khu vực này chưa có quán đối tác nào mở bán túi giờ vàng.'}
        {' '}Để lại liên hệ, chúng tôi báo ngay khi có quán đầu tiên.
      </p>

      {joined ? (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-brand-soft px-4 py-3 font-semibold"><CheckCircle2 size={20} className="text-ok" aria-hidden="true" />Đã đăng ký nhận thông báo</p>
      ) : formOpen ? (
        <form onSubmit={join} noValidate className="grid w-full gap-2 text-left">
          <label className="grid gap-1 text-sm font-semibold">Số điện thoại hoặc email
            <input className="field" value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="tel" inputMode="email" aria-invalid={!!error} autoFocus />
          </label>
          {error && <p role="alert" className="text-sm text-danger-text">{error}</p>}
          <button type="submit" className="btn-primary" disabled={sending}>{sending && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}Gửi đăng ký</button>
          <p className="text-[13px] text-muted">Chỉ dùng để báo khi khu vực có quán, theo Chính sách bảo mật của BlindBag.</p>
        </form>
      ) : (
        <button type="button" className="btn-primary w-full" onClick={() => setFormOpen(true)}><BellRing size={18} aria-hidden="true" />Đăng ký nhận thông báo khi có quán</button>
      )}
      <button type="button" className="btn-secondary w-full" onClick={() => setApplyOpen(true)}><Store size={18} aria-hidden="true" />Đăng ký mở gian hàng đối tác</button>

      <div className="flex flex-wrap justify-center gap-x-4">
        {nextRadius && (
          <button type="button" className="min-h-[44px] font-semibold text-brand-text underline" onClick={() => setAreaPreference({ mode: 'near', radiusKm: nextRadius })}>Mở rộng lên {nextRadius} km</button>
        )}
        <button type="button" className="inline-flex min-h-[44px] items-center gap-1 font-semibold text-brand-text underline" onClick={onPickArea}><MapPinned size={16} aria-hidden="true" />Chọn khu vực khác</button>
      </div>
      {applyOpen && <ApplicationSheet area={area} onClose={() => setApplyOpen(false)} />}
    </section>
  );
}
