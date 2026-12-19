import { useEffect, useId, useState } from 'react';
import { Crosshair, ExternalLink, Loader2, MapPin } from 'lucide-react';
import { PROVINCES, PROVINCE_BY_CODE, areasOf } from '../../data/vietnamLocations.js';
import { requestUserLocation, useUserLocation } from '../../hooks/useUserLocation.js';
import { isVnCoord, parseLatLng } from '../../utils/address.js';
import { placeUrl } from '../../utils/deliveryApps.js';

/**
 * Ô nhập địa chỉ toàn quốc dùng chung cho form đăng ký đối tác và cài đặt cửa hàng trong MyStore:
 *   Tỉnh/Thành → Quận/Huyện/Thị xã (khu vực) → Phường/Xã → Số nhà, tên đường → Ghim tọa độ.
 * Ghim tọa độ miễn phí (0đ API): lấy GPS khi đang đứng tại quán, hoặc dán link / tọa độ Google Maps;
 * xem trước bằng khung Google Maps nhúng không cần API key.
 *
 * value: { provinceCode, district, ward, street, lat, lng }  ·  onChange(nextValue)
 */
export default function AddressFields({ value, onChange, errors = {}, requirePin = false }) {
  const id = useId();
  const set = (patch) => onChange({ ...value, ...patch });
  const areas = areasOf(value.provinceCode);
  const location = useUserLocation();
  const [waitingGps, setWaitingGps] = useState(false);
  const [paste, setPaste] = useState('');
  const [pasteError, setPasteError] = useState('');
  const hasPin = isVnCoord(value.lat, value.lng);

  // Bấm "Dùng vị trí hiện tại" → khi GPS trả về thì điền tọa độ một lần.
  useEffect(() => {
    if (!waitingGps || location.status === 'locating') return;
    setWaitingGps(false);
    if (location.status === 'gps') onChange({ ...value, lat: +location.lat.toFixed(6), lng: +location.lng.toFixed(6) });
  }, [waitingGps, location, value, onChange]);

  const useGps = () => {
    setWaitingGps(true);
    requestUserLocation({ force: true });
  };

  const applyPaste = () => {
    const c = parseLatLng(paste);
    if (!c) return setPasteError('Không đọc được tọa độ. Dán link Google Maps của quán hoặc dạng "16.0717, 108.2244".');
    if (!isVnCoord(c.lat, c.lng)) return setPasteError('Tọa độ nằm ngoài lãnh thổ Việt Nam — kiểm tra lại (vĩ độ trước, kinh độ sau).');
    setPasteError('');
    setPaste('');
    set({ lat: c.lat, lng: c.lng });
  };

  const fieldErr = (k) => errors[k] && <span className="text-sm font-normal text-danger-text" id={`${id}-${k}-err`}>{errors[k]}</span>;

  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Tỉnh / Thành phố
          <select className="field" value={value.provinceCode} aria-invalid={!!errors.provinceCode}
            onChange={(e) => set({ provinceCode: e.target.value, district: '' })}>
            {PROVINCES.map((p) => <option key={p.code} value={p.code}>{p.short}</option>)}
          </select>
          {fieldErr('provinceCode')}
        </label>
        <label className="grid gap-1 text-sm font-semibold">Quận / Huyện / Thị xã
          <select className="field" value={areas.includes(value.district) ? value.district : value.district ? '__other' : ''}
            onChange={(e) => set({ district: e.target.value === '__other' ? ' ' : e.target.value })}>
            <option value="">— Không chọn —</option>
            {areas.map((a) => <option key={a} value={a}>{a}</option>)}
            <option value="__other">Khu vực khác…</option>
          </select>
        </label>
      </div>
      {value.district && !areas.includes(value.district) && (
        <label className="grid gap-1 text-sm font-semibold">Tên khu vực (quận/huyện/thị xã)
          <input className="field" value={value.district.trimStart()} maxLength={60} onChange={(e) => set({ district: e.target.value })} placeholder="Ví dụ: Thị xã Phú Mỹ" />
        </label>
      )}
      <p className="-mt-1 text-[13px] text-muted">Từ 01/07/2025 không còn cấp huyện; ô này là khu vực quen gọi để khách và tài xế dễ tìm, có thể bỏ trống.</p>

      <label className="grid gap-1 text-sm font-semibold">Phường / Xã
        <input className="field" value={value.ward} maxLength={80} autoComplete="address-level3" onChange={(e) => set({ ward: e.target.value })}
          placeholder={`Ví dụ: ${PROVINCE_BY_CODE[value.provinceCode]?.type === 'city' ? 'Phường Hải Châu' : 'Xã Tân Lập'}`} aria-invalid={!!errors.ward} />
        {fieldErr('ward')}
      </label>
      <label className="grid gap-1 text-sm font-semibold">Số nhà, tên đường
        <input className="field" value={value.street} maxLength={160} autoComplete="street-address" onChange={(e) => set({ street: e.target.value })}
          placeholder="Ví dụ: 120 Bạch Đằng" aria-invalid={!!errors.street} />
        {fieldErr('street')}
      </label>

      <fieldset className="grid gap-2 rounded-2xl border border-line p-3">
        <legend className="px-1 text-sm font-semibold">Ghim vị trí cửa hàng{requirePin ? '' : ' (khuyến khích)'}</legend>
        <p className="flex items-center gap-1.5 text-sm" data-testid="pin-status">
          <MapPin size={16} className={hasPin ? 'text-ok' : 'text-muted'} aria-hidden="true" />
          {hasPin ? <>Đã ghim: <b className="font-mono">{value.lat.toFixed(5)}, {value.lng.toFixed(5)}</b></> : 'Chưa ghim tọa độ'}
        </p>
        <button type="button" className="btn-secondary btn-sm" onClick={useGps} disabled={waitingGps}>
          {waitingGps ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Crosshair size={16} aria-hidden="true" />}
          Dùng vị trí hiện tại (khi đang ở quán)
        </button>
        {!waitingGps && ['denied', 'error', 'unsupported', 'insecure'].includes(location.status) && (
          <p className="text-sm text-danger-text">Không lấy được GPS — dán link Google Maps của quán bên dưới.</p>
        )}
        <div className="flex gap-2">
          <input className="field flex-1" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Dán link Google Maps hoặc tọa độ" aria-label="Dán link Google Maps hoặc tọa độ" />
          <button type="button" className="btn-ghost btn-sm shrink-0" onClick={applyPaste}>Ghim</button>
        </div>
        {pasteError && <p className="text-sm text-danger-text" role="alert">{pasteError}</p>}
        {fieldErr('pin')}
        {hasPin && (
          <>
            {/* Xem trước miễn phí: Google Maps nhúng không cần API key (frame-src *.google.com đã cho phép trong CSP). */}
            <iframe title="Xem trước vị trí đã ghim" className="h-44 w-full rounded-xl border border-line" loading="lazy" referrerPolicy="no-referrer-when-downgrade"
              src={`https://maps.google.com/maps?q=${value.lat},${value.lng}&z=17&output=embed`} />
            <a className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-brand-text underline" href={placeUrl(value)} target="_blank" rel="noopener noreferrer">
              Kiểm tra trên Google Maps<ExternalLink size={14} aria-hidden="true" />
            </a>
          </>
        )}
      </fieldset>
    </div>
  );
}
