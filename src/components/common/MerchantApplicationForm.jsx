import { useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { CATEGORIES } from '../../data/mockData.js';
import { DEFAULT_PROVINCE_CODE, PROVINCE_BY_CODE } from '../../data/vietnamLocations.js';
import { normalizeContact, submitMerchantApplication } from '../../services/nationwide.js';
import { isVnCoord } from '../../utils/address.js';
import AddressFields from './AddressFields.jsx';

const STORE_TYPES = CATEGORIES.filter((c) => c.id !== 'all');

/**
 * Form đăng ký mở gian hàng đối tác — dùng cho mọi tỉnh/thành trên cả nước.
 * Dùng ở landing (mục "Dành cho cửa hàng") và ở màn Khám phá khi khu vực chưa có quán (điền sẵn tỉnh/thành).
 */
export default function MerchantApplicationForm({ provinceCode = DEFAULT_PROVINCE_CODE, district = '', titleId, onSubmitted }) {
  const [form, setForm] = useState({
    storeName: '', category: 'bakery', contactName: '', phone: '',
    address: { provinceCode, district, ward: '', street: '', lat: null, lng: null },
  });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(null);
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const validate = () => {
    const e = {};
    if (form.storeName.trim().length < 2) e.storeName = 'Nhập tên cửa hàng.';
    if (form.contactName.trim().length < 2) e.contactName = 'Nhập tên người liên hệ.';
    if (!normalizeContact(form.phone) || form.phone.includes('@')) e.phone = 'Số điện thoại di động chưa đúng (ví dụ 0901 234 567).';
    if (form.address.ward.trim().length < 2) e.ward = 'Nhập phường / xã.';
    if (form.address.street.trim().length < 3) e.street = 'Nhập số nhà, tên đường.';
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (sending) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      ev.currentTarget.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }
    setSending(true);
    const a = form.address;
    const r = await submitMerchantApplication({
      storeName: form.storeName.trim(), category: form.category, contactName: form.contactName.trim(), phone: normalizeContact(form.phone),
      provinceCode: a.provinceCode, district: a.district.trim(), ward: a.ward.trim(), street: a.street.trim(),
      lat: isVnCoord(a.lat, a.lng) ? a.lat : null, lng: isVnCoord(a.lat, a.lng) ? a.lng : null,
    });
    setSending(false);
    if (!r.ok) {
      setErrors({ form: r.code === 'NETWORK' ? 'Mất kết nối mạng, vui lòng thử lại.' : 'Chưa gửi được đăng ký, vui lòng thử lại sau.' });
      return;
    }
    setDone({ demo: r.demo, province: PROVINCE_BY_CODE[a.provinceCode].short });
    onSubmitted?.();
  };

  if (done) {
    return (
      <div role="status" className="grid justify-items-start gap-2 rounded-2xl bg-brand-soft p-4" data-testid="application-done">
        <CheckCircle2 size={28} className="text-ok" aria-hidden="true" />
        <p className="font-bold">Cảm ơn {form.storeName.trim()}! BlindBag đã nhận đăng ký tại {done.province}.</p>
        <p className="text-sm text-muted">
          {done.demo
            ? 'Hệ thống đăng ký chưa kết nối máy chủ nên thông tin mới chỉ được lưu trên thiết bị này. Vui lòng gửi thêm email cho đội đối tác (ở chân trang) để chắc chắn được liên hệ.'
            : 'Đội ngũ đối tác sẽ gọi xác minh trong 1–2 ngày làm việc.'}
        </p>
      </div>
    );
  }

  const err = (k) => errors[k] && <span className="text-sm font-normal text-danger-text">{errors[k]}</span>;
  return (
    <form onSubmit={submit} noValidate className="grid gap-3" aria-labelledby={titleId}>
      <label className="grid gap-1 text-sm font-semibold">Tên cửa hàng
        <input className="field" autoComplete="organization" placeholder="Ví dụ: Tiệm bánh Mây" value={form.storeName} maxLength={120}
          aria-invalid={!!errors.storeName} onChange={(e) => set({ storeName: e.target.value })} />
        {err('storeName')}
      </label>
      <label className="grid gap-1 text-sm font-semibold">Loại hình
        <select className="field" value={form.category} onChange={(e) => set({ category: e.target.value })}>
          {STORE_TYPES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Người liên hệ
          <input className="field" autoComplete="name" value={form.contactName} maxLength={80} aria-invalid={!!errors.contactName} onChange={(e) => set({ contactName: e.target.value })} />
          {err('contactName')}
        </label>
        <label className="grid gap-1 text-sm font-semibold">Số điện thoại
          <input className="field" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} maxLength={20} aria-invalid={!!errors.phone} onChange={(e) => set({ phone: e.target.value })} />
          {err('phone')}
        </label>
      </div>
      <AddressFields value={form.address} onChange={(address) => set({ address })} errors={errors} />
      {errors.form && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-text">{errors.form}</p>}
      <button type="submit" className="btn-primary w-full" disabled={sending}>
        {sending && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}Đăng ký cửa hàng
      </button>
    </form>
  );
}
