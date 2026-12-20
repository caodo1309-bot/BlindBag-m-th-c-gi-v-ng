import { useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Camera, Check, ImagePlus, Loader2, Repeat, Sparkles, Trash2, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useModal } from '../../hooks/useModal.js';
import { ALLERGEN_TAGS, CATEGORIES } from '../../data/mockData.js';
import {
  BAG_LIMITS, bagToForm, discountOf, emptyBagForm, formatMoney, payoutPreview, suggestedPrice, validateBagForm,
} from '../../utils/bagForm.js';
import { IMAGE_ACCEPT, uploadBagImage } from '../../utils/bagImage.js';
import { isPhoto, parseSample } from '../../utils/bagImageKind.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import BagImage from '../common/BagImage.jsx';
import Stepper from '../common/Stepper.jsx';
import MoneyInput from './MoneyInput.jsx';

const BAG_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'all');
const TONES = ['a', 'b', 'c'];
const SUGGEST = [40, 50, 60];
const FIELD_ORDER = ['name', 'category', 'description', 'allergenTags', 'allergens', 'image', 'originalPrice', 'price', 'dailyQty', 'saleOpen', 'pickupFrom', 'pickupTo'];

/**
 * Form tạo mới / chỉnh sửa / nhân bản "Túi giờ vàng" trong MyStore, tối ưu thao tác một tay trên điện thoại:
 * nút ≥ 44px, ô tiền tự định dạng "45.000", báo lỗi tiếng Việt ngay dưới từng ô, tính % giảm và
 * số tiền quán thực nhận mỗi túi theo thời gian thực (cùng công thức với sổ cái Ví BlindBag).
 *
 * mode: 'create' | 'edit' | 'duplicate' · bag: túi gốc (edit/duplicate)
 */
export default function BagFormModal({ storeId, mode = 'create', bag = null, onClose, onSaved }) {
  const { state, actions } = useBlindBagStore();
  const uid = useId();
  const initial = useMemo(() => {
    if (!bag) return emptyBagForm();
    const f = bagToForm(bag);
    return mode === 'duplicate' ? { ...f, name: `${f.name} (bản sao)`.slice(0, BAG_LIMITS.nameMax) } : f;
  }, [bag, mode]);
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [upload, setUpload] = useState({ busy: false, error: '', note: '' });
  const formRef = useRef(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);

  const requestClose = () => (dirty ? setConfirmClose(true) : onClose());
  const closeRef = useModal(requestClose);

  const live = validateBagForm(form);
  const shownErrors = touched ? live.errors : errors;
  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setConfirmClose(false);
  };
  const discount = discountOf(form.originalPrice, form.price);
  const payout = payoutPreview(form.price, state.commissionRate);
  const title = { create: 'Tạo túi mới', edit: 'Chỉnh sửa túi', duplicate: 'Nhân bản túi' }[mode];

  const id = (k) => `${uid}-${k}`;
  const err = (k) => shownErrors[k] && <p id={id(`${k}-err`)} className="text-sm font-medium text-danger-text" role="alert">{shownErrors[k]}</p>;
  const warn = (k) => !shownErrors[k] && live.warnings[k] && (
    <p id={id(`${k}-warn`)} className="flex items-start gap-1.5 text-sm text-accent-text"><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{live.warnings[k]}</p>
  );
  const describedBy = (k) => [shownErrors[k] && id(`${k}-err`), live.warnings[k] && id(`${k}-warn`)].filter(Boolean).join(' ') || undefined;

  const toggleTag = (t) => set({ allergenTags: form.allergenTags.includes(t) ? form.allergenTags.filter((x) => x !== t) : [...form.allergenTags, t] });

  const pickFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // chọn lại cùng một ảnh vẫn kích hoạt onChange
    if (!file) return;
    setUpload({ busy: true, error: '', note: '' });
    const r = await uploadBagImage(file, { storeId });
    if (!r.ok) {
      setUpload({ busy: false, error: r.message, note: '' });
      return;
    }
    set({ image: r.url });
    setUpload({ busy: false, error: '', note: `Đã nén còn ${Math.max(1, Math.round(r.bytes / 1024))} KB${r.demo ? ' · bản demo lưu ảnh trên máy này' : ''}.` });
  };

  const submit = (e) => {
    e.preventDefault();
    const { errors: errs } = validateBagForm(form);
    setErrors(errs);
    setTouched(true);
    const first = FIELD_ORDER.find((k) => errs[k]);
    if (first) {
      formRef.current?.querySelector(`[data-field="${first}"]`)?.focus();
      return;
    }
    actions.saveBag(storeId, mode === 'edit' ? bag.id : null, form);
    onSaved?.(mode === 'edit' ? `Đã lưu “${form.name.trim()}”.` : `Đã tạo “${form.name.trim()}” · mở bán ${form.dailyQty} túi hôm nay.`);
    onClose();
  };

  const sample = parseSample(form.image);
  const sectionTitle = 'text-[17px] font-bold';

  return createPortal(
    <div className="fixed inset-0 z-[60] text-ink">
      <div className="absolute inset-0 bg-slate-900/55" onClick={requestClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby={id('title')} data-testid="bag-form"
        className="absolute inset-x-0 bottom-0 flex max-h-[94dvh] flex-col rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[520px] md:rounded-l-3xl md:rounded-tr-none">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 id={id('title')} className="text-xl font-bold">{title}</h2>
          <button ref={closeRef} type="button" onClick={requestClose} aria-label="Đóng" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface2"><X size={22} /></button>
        </div>

        <form ref={formRef} onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="grid flex-1 gap-6 overflow-y-auto px-5 pb-6 pt-4">
            {/* ---------- Ảnh ---------- */}
            <fieldset className="grid gap-2">
              <legend className={`${sectionTitle} mb-2`}>Ảnh minh họa</legend>
              <div className={`relative aspect-video overflow-hidden rounded-2xl cat-${form.category}`}>
                <BagImage image={form.image} category={form.category} alt={`Ảnh ${form.name || 'túi giờ vàng'}`} />
                {upload.busy && (
                  <div role="status" className="absolute inset-0 grid place-items-center bg-slate-900/45 font-semibold text-white">
                    <span className="flex items-center gap-2"><Loader2 size={20} className="animate-spin" aria-hidden="true" />Đang nén & tải ảnh…</span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="btn-secondary btn-sm cursor-pointer">
                  <Camera size={18} aria-hidden="true" />Chụp ảnh
                  <input type="file" accept={IMAGE_ACCEPT} capture="environment" className="sr-only" onChange={pickFile} disabled={upload.busy} data-testid="bag-photo-camera" />
                </label>
                <label className="btn-secondary btn-sm cursor-pointer">
                  <ImagePlus size={18} aria-hidden="true" />Chọn từ máy
                  <input type="file" accept={IMAGE_ACCEPT} className="sr-only" onChange={pickFile} disabled={upload.busy} data-field="image" data-testid="bag-photo-file" />
                </label>
              </div>
              {upload.error && <p className="text-sm font-medium text-danger-text" role="alert">{upload.error}</p>}
              {upload.note && <p className="text-sm text-muted" role="status">{upload.note}</p>}
              {err('image')}
              <p className="text-sm font-semibold">Hoặc chọn nhanh ảnh mẫu · {BAG_CATEGORIES.find((c) => c.id === form.category)?.label}</p>
              <div role="radiogroup" aria-label="Ảnh mẫu theo danh mục" className="grid grid-cols-4 gap-2">
                {TONES.map((t, i) => {
                  const value = `sample:${form.category}:${t}`;
                  const on = form.image === value;
                  return (
                    <button key={t} type="button" role="radio" aria-checked={on} aria-label={`Ảnh mẫu ${i + 1}`} onClick={() => set({ image: value })}
                      className={`relative aspect-[4/3] min-h-[44px] overflow-hidden rounded-xl border-2 cat-${form.category} ${on ? 'border-brand' : 'border-transparent'}`}>
                      <BagImage image={value} category={form.category} />
                      {on && <Check size={18} className="absolute right-1 top-1 rounded-full bg-brand p-0.5 text-white" aria-hidden="true" />}
                    </button>
                  );
                })}
                <button type="button" onClick={() => set({ image: null })} aria-pressed={form.image === null}
                  className={`grid min-h-[44px] place-items-center rounded-xl border-2 text-center text-[13px] font-semibold ${form.image === null ? 'border-brand bg-brand-soft text-brand-text' : 'border-line text-muted'}`}>
                  {isPhoto(form.image) ? <span className="flex flex-col items-center"><Trash2 size={16} aria-hidden="true" />Bỏ ảnh</span> : 'Mặc định'}
                </button>
              </div>
              {sample && <p className="sr-only" aria-live="polite">Đã chọn ảnh mẫu.</p>}
            </fieldset>

            {/* ---------- Thông tin cơ bản ---------- */}
            <fieldset className="grid gap-3">
              <legend className={`${sectionTitle} mb-2`}>Thông tin cơ bản</legend>
              <div className="grid gap-1">
                <label htmlFor={id('name')} className="text-sm font-semibold">Tên túi</label>
                <input id={id('name')} data-field="name" className="field" value={form.name} maxLength={BAG_LIMITS.nameMax} autoComplete="off" enterKeyHint="next"
                  placeholder="Ví dụ: Túi bánh mì & croissant cuối ngày" aria-invalid={!!shownErrors.name} aria-describedby={describedBy('name')}
                  onChange={(e) => set({ name: e.target.value })} />
                {err('name')}
              </div>
              <div className="grid gap-1">
                <span className="text-sm font-semibold" id={id('cat-label')}>Danh mục</span>
                <div role="radiogroup" aria-labelledby={id('cat-label')} className="grid grid-cols-2 gap-2">
                  {BAG_CATEGORIES.map((c, i) => {
                    const on = form.category === c.id;
                    return (
                      <button key={c.id} type="button" role="radio" aria-checked={on} data-field={i === 0 ? 'category' : undefined}
                        onClick={() => set({ category: c.id, image: parseSample(form.image) ? `sample:${c.id}:${parseSample(form.image).tone}` : form.image })}
                        className={`min-h-[48px] rounded-xl border px-3 text-left text-[15px] font-semibold ${on ? 'border-brand bg-brand-soft text-brand-text' : 'border-line bg-surface'}`}>
                        {c.label}
                      </button>
                    );
                  })}
                </div>
                {err('category')}
              </div>
              <div className="grid gap-1">
                <label htmlFor={id('description')} className="flex justify-between text-sm font-semibold">
                  Mô tả nhóm món dự kiến
                  <span className="font-normal text-muted">{form.description.length}/{BAG_LIMITS.descMax}</span>
                </label>
                <textarea id={id('description')} data-field="description" className="field min-h-[96px] py-3" rows={3} maxLength={BAG_LIMITS.descMax}
                  placeholder="Ví dụ: 4–6 món gồm bánh mì que, croissant, bánh ngọt còn lại trong ngày."
                  value={form.description} aria-invalid={!!shownErrors.description} aria-describedby={describedBy('description')}
                  onChange={(e) => set({ description: e.target.value })} />
                {err('description')}
              </div>
              <div className="grid gap-1.5">
                <span className="text-sm font-semibold" id={id('tags-label')}>Lưu ý dị ứng / chế độ ăn</span>
                <div role="group" aria-labelledby={id('tags-label')} className="flex flex-wrap gap-2">
                  {ALLERGEN_TAGS.map((t, i) => {
                    const on = form.allergenTags.includes(t.id);
                    const tone = t.diet ? 'border-ok bg-brand-soft text-brand-text' : 'border-accent bg-accent-soft text-accent-text';
                    return (
                      <button key={t.id} type="button" aria-pressed={on} data-field={i === 0 ? 'allergenTags' : undefined} onClick={() => toggleTag(t.id)}
                        className={`min-h-[44px] rounded-full border px-3.5 text-[15px] font-semibold ${on ? tone : 'border-line bg-surface'}`}>
                        {on && <Check size={14} className="-ml-0.5 mr-1 inline" aria-hidden="true" />}{t.label}
                      </button>
                    );
                  })}
                </div>
                {err('allergenTags')}
                <label htmlFor={id('allergens')} className="mt-1 text-sm font-semibold">Ghi chú thêm (không bắt buộc)</label>
                <input id={id('allergens')} data-field="allergens" className="field" value={form.allergens} maxLength={BAG_LIMITS.noteMax}
                  placeholder="Ví dụ: tiramisu có thể có rượu rum" aria-invalid={!!shownErrors.allergens} onChange={(e) => set({ allergens: e.target.value })} />
                {err('allergens')}
              </div>
            </fieldset>

            {/* ---------- Giá ---------- */}
            <fieldset className="grid gap-3">
              <legend className={`${sectionTitle} mb-2`}>Thiết lập giá</legend>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid content-start gap-1">
                  <label htmlFor={id('originalPrice')} className="text-sm font-semibold">Giá gốc tham khảo</label>
                  <MoneyInput id={id('originalPrice')} value={form.originalPrice} onChange={(v) => set({ originalPrice: v })} placeholder="150.000" field="originalPrice"
                    invalid={!!shownErrors.originalPrice} describedBy={describedBy('originalPrice')} />
                  {err('originalPrice')}
                </div>
                <div className="grid content-start gap-1">
                  <label htmlFor={id('price')} className="text-sm font-semibold">Giá giờ vàng</label>
                  <MoneyInput id={id('price')} value={form.price} onChange={(v) => set({ price: v })} placeholder="49.000" field="price"
                    invalid={!!shownErrors.price} describedBy={describedBy('price')} />
                </div>
              </div>
              {err('price')}
              {warn('price')}
              <div className="flex items-center gap-2" aria-live="polite">
                <span data-testid="discount" className={`rounded-full px-3 py-1.5 text-[15px] font-extrabold ${discount == null ? 'bg-surface2 text-muted' : discount >= BAG_LIMITS.suggestMin && discount <= BAG_LIMITS.suggestMax ? 'bg-brand-soft text-brand-text' : 'bg-accent-soft text-accent-text'}`}>
                  {discount == null ? 'Giảm —%' : `Giảm ${discount}%`}
                </span>
                <span className="text-sm text-muted">{form.originalPrice > 0 ? 'Gợi ý giá theo mức giảm:' : 'Nhập giá gốc để xem gợi ý giá.'}</span>
              </div>
              {form.originalPrice > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {SUGGEST.map((p) => {
                    const v = suggestedPrice(form.originalPrice, p);
                    const on = form.price === v;
                    return (
                      <button key={p} type="button" onClick={() => set({ price: v })} aria-pressed={on} aria-label={`Áp dụng giảm ${p}%: ${formatMoney(v)} đồng`}
                        className={`grid min-h-[52px] place-items-center rounded-xl border px-1 leading-tight ${on ? 'border-brand bg-brand-soft text-brand-text' : 'border-line bg-surface'}`}>
                        <span className="flex items-center gap-1 text-[13px] font-semibold text-muted"><Sparkles size={13} aria-hidden="true" />−{p}%</span>
                        <b className="tabular-nums">{formatMoney(v)}đ</b>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-line" data-testid="payout-table">
                <table className="w-full text-[15px]">
                  <caption className="bg-surface2 px-4 py-2 text-left text-sm font-semibold">Ước tính mỗi túi (phí nền tảng hiện tại {state.commissionRate}%)</caption>
                  <tbody className="divide-y divide-line">
                    <tr><th scope="row" className="px-4 py-2.5 text-left font-medium text-muted">Giá bán khách trả</th><td className="px-4 py-2.5 text-right font-bold tabular-nums">{payout ? formatVnd(payout.gross) : '—'}</td></tr>
                    <tr><th scope="row" className="px-4 py-2.5 text-left font-medium text-muted">Phí nền tảng ({state.commissionRate}%)</th><td className="px-4 py-2.5 text-right font-bold tabular-nums">{payout ? `−${formatVnd(payout.fee)}` : '—'}</td></tr>
                    <tr className="bg-brand-soft"><th scope="row" className="px-4 py-3 text-left font-bold text-brand-text">Quán thực nhận vào Ví mỗi túi</th><td className="px-4 py-3 text-right text-lg font-extrabold tabular-nums text-brand-text" data-testid="payout-net">{payout ? formatVnd(payout.net) : '—'}</td></tr>
                  </tbody>
                </table>
                {payout && form.dailyQty > 0 && (
                  <p className="border-t border-line px-4 py-2 text-sm text-muted">Bán hết {form.dailyQty} túi/ngày ≈ thực nhận <b className="text-ink">{formatVnd(payout.net * form.dailyQty)}</b>. Tiền về số dư khả dụng sau khi khách nhận túi.</p>
                )}
              </div>
            </fieldset>

            {/* ---------- Tồn kho & giờ ---------- */}
            <fieldset className="grid gap-3">
              <legend className={`${sectionTitle} mb-2`}>Tồn kho & khung giờ</legend>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold" id={id('qty-label')}>Số túi mở bán mỗi ngày</p>
                  <p className="text-sm text-muted">{mode === 'edit' ? 'Tồn kho hôm nay chỉnh nhanh ở tab Hôm nay.' : 'Hôm nay mở bán đúng số túi này.'}</p>
                </div>
                <Stepper size="lg" label="Số túi mở bán mỗi ngày" value={form.dailyQty} min={BAG_LIMITS.qtyMin} max={BAG_LIMITS.qtyMax} onChange={(v) => set({ dailyQty: v })} />
              </div>
              <span data-field="dailyQty" tabIndex={-1} />
              {err('dailyQty')}
              <div className="grid grid-cols-3 gap-2">
                {[['saleOpen', 'Mở bán lúc'], ['pickupFrom', 'Nhận từ'], ['pickupTo', 'Nhận đến']].map(([k, label]) => (
                  <div key={k} className="grid content-start gap-1">
                    <label htmlFor={id(k)} className="text-sm font-semibold">{label}</label>
                    <input id={id(k)} data-field={k} type="time" className="field px-2" value={form[k]} aria-invalid={!!shownErrors[k]} aria-describedby={describedBy(k)}
                      onChange={(e) => set({ [k]: e.target.value })} />
                  </div>
                ))}
              </div>
              <p className="-mt-1 text-sm text-muted">Để trống “Mở bán lúc” = mở bán ngay theo lịch bán của quán.</p>
              {err('saleOpen')}{err('pickupFrom')}{err('pickupTo')}{warn('pickupTo')}
              <label className="flex min-h-[56px] cursor-pointer items-center gap-3 rounded-2xl border border-line px-4 py-2">
                <Repeat size={20} className="shrink-0 text-brand-text" aria-hidden="true" />
                <span className="flex-1">
                  <span className="block font-semibold">Lặp lại mỗi ngày</span>
                  <span className="block text-sm text-muted">Sáng mai tự mở lại {form.dailyQty} túi, nhân viên không phải tạo lại.</span>
                </span>
                <input type="checkbox" role="switch" className="h-7 w-12 shrink-0 cursor-pointer accent-brand" checked={form.isRecurring} onChange={(e) => set({ isRecurring: e.target.checked })} />
              </label>
              {mode === 'edit' && <p className="text-sm text-muted">Đơn đã đặt giữ nguyên giá lúc thanh toán. Đổi giờ nhận sẽ tự báo khách đang chờ nhận.</p>}
            </fieldset>
          </div>

          <div className="border-t border-line bg-surface px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3">
            {confirmClose ? (
              <div role="alertdialog" aria-label="Bỏ thay đổi chưa lưu" className="grid gap-2">
                <p className="font-semibold">Bỏ các thay đổi chưa lưu?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className="btn-ghost" onClick={() => setConfirmClose(false)}>Tiếp tục sửa</button>
                  <button type="button" className="btn-danger" onClick={onClose}>Bỏ thay đổi</button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-[auto_1fr] gap-2">
                <button type="button" className="btn-ghost" onClick={requestClose}>Hủy</button>
                <button type="submit" className="btn-primary" disabled={upload.busy}>{mode === 'edit' ? 'Lưu thay đổi' : 'Lưu & mở bán'}</button>
              </div>
            )}
          </div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
