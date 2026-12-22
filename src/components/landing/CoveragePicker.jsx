import { useEffect, useId, useState } from 'react';
import { ArrowRight, Loader2, MapPin } from 'lucide-react';
import { PROVINCES, PROVINCE_BY_CODE } from '../../data/vietnamLocations.js';
import { getProvinceCoverage, hasBackend } from '../../services/nationwide.js';
import { setAreaPreference } from '../../store/areaPreference.js';
import { formatCount } from '../../config/landing.js';
import AppLink from './AppLink.jsx';

const GROUPS = [
  ['Thành phố trực thuộc trung ương', PROVINCES.filter((p) => p.type === 'city')],
  ['Tỉnh', PROVINCES.filter((p) => p.type === 'province').sort((a, b) => a.short.localeCompare(b.short, 'vi'))],
];

/**
 * Thanh chọn nhanh Tỉnh/Thành phố trong Hero: xem trước mức độ phủ sóng hôm nay
 * (số túi và cửa hàng lấy thật từ máy chủ khi đã kết nối), rồi mở ứng dụng đúng khu vực đó.
 */
export default function CoveragePicker() {
  const id = useId();
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null); // null | { loading } | coverage
  const province = PROVINCE_BY_CODE[code];

  useEffect(() => {
    if (!code || !hasBackend()) {
      setResult(null);
      return undefined;
    }
    let alive = true;
    setResult({ loading: true });
    getProvinceCoverage(code).then((r) => alive && setResult(r));
    return () => { alive = false; };
  }, [code]);

  let status = null;
  if (province) {
    if (result?.loading) {
      status = <span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin" aria-hidden="true" />Đang kiểm tra túi tại {province.short}…</span>;
    } else if (result?.ok && result.bags > 0) {
      status = <>Hôm nay có <strong>{formatCount(result.bags)}{result.more ? '+' : ''} túi</strong> từ <strong>{formatCount(result.stores)}{result.more ? '+' : ''} cửa hàng</strong> tại {province.short}.</>;
    } else if (result?.ok) {
      status = <>Chưa có túi mở bán tại {province.short} lúc này. Mở ứng dụng để nhận thông báo khi có quán, hoặc giới thiệu quán quen của bạn.</>;
    } else {
      status = <>BlindBag phục vụ và nhận đăng ký đối tác tại {province.name}. Mở ứng dụng để xem túi đang bán quanh bạn.</>;
    }
  }

  return (
    <div className="mt-8 max-w-xl rounded-2xl bg-white p-3 text-slate-900 shadow-2xl sm:p-4" data-testid="coverage-picker">
      <label htmlFor={id} className="flex items-center gap-2 text-sm font-bold text-slate-700">
        <MapPin size={16} className="text-accent" aria-hidden="true" />Xem phủ sóng tại tỉnh, thành phố của bạn
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <select id={id} className="min-h-[48px] w-full flex-1 rounded-xl border border-slate-300 bg-white px-3 text-base font-semibold text-slate-900" value={code} onChange={(e) => setCode(e.target.value)}>
          <option value="">Chọn 1 trong 34 tỉnh, thành phố…</option>
          {GROUPS.map(([label, list]) => (
            <optgroup key={label} label={label}>
              {list.map((p) => <option key={p.code} value={p.code}>{p.short}</option>)}
            </optgroup>
          ))}
        </select>
        <AppLink
          route={{ tab: 'explore' }}
          before={() => code && setAreaPreference({ mode: 'province', provinceCode: code, area: null })}
          className="btn-primary shrink-0"
          data-testid="coverage-open"
        >
          {province ? `Xem túi tại ${province.short}` : 'Xem túi gần tôi'}<ArrowRight size={18} aria-hidden="true" />
        </AppLink>
      </div>
      <p className="mt-2 min-h-[24px] text-sm text-slate-700" role="status" aria-live="polite">{status}</p>
    </div>
  );
}
