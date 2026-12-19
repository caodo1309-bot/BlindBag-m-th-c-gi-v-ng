import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Crosshair, Loader2, LocateFixed, MapPin, Search, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useModal } from '../../hooks/useModal.js';
import { requestUserLocation, useUserLocation } from '../../hooks/useUserLocation.js';
import { PROVINCE_BY_CODE, searchProvinces } from '../../data/vietnamLocations.js';
import { RADIUS_OPTIONS, setAreaPreference, useAreaPreference } from '../../store/areaPreference.js';
import { selectAllStores } from '../../store/selectors.js';

const GPS_NOTE = {
  denied: 'Bạn đã tắt quyền vị trí. Bật lại trong Cài đặt của máy, hoặc chọn tỉnh/thành bên dưới.',
  error: 'Chưa lấy được vị trí. Thử lại hoặc chọn tỉnh/thành bên dưới.',
  unsupported: 'Thiết bị không hỗ trợ định vị — chọn tỉnh/thành bên dưới.',
  insecure: 'Cần HTTPS để định vị — chọn tỉnh/thành bên dưới.',
};

/**
 * Bộ chọn khu vực toàn quốc: "Gần tôi" theo GPS + bán kính, hoặc Tỉnh/Thành → Quận/Huyện/Thị xã.
 * Lựa chọn được lưu localStorage (areaPreference) để lần sau mở app nhớ đúng thành phố.
 */
export default function LocationPickerModal({ onClose }) {
  const { state } = useBlindBagStore();
  const pref = useAreaPreference();
  const location = useUserLocation();
  const closeRef = useModal(onClose);
  const [query, setQuery] = useState('');
  const [provinceCode, setProvinceCode] = useState(null); // bước 2: đang chọn khu vực trong tỉnh này
  const [awaitGps, setAwaitGps] = useState(false);

  // Chọn "Gần tôi" khi chưa có GPS: chờ vị trí rồi tự đóng; bị từ chối thì ở lại để khách chọn tỉnh/thành.
  useEffect(() => {
    if (!awaitGps || location.status === 'locating') return;
    setAwaitGps(false);
    if (location.status === 'gps') onClose();
  }, [awaitGps, location.status, onClose]);

  // Số quán theo tỉnh và theo khu vực (quận/huyện) để ghi "3 quán" / "Sắp có".
  const counts = useMemo(() => {
    const byProvince = {};
    const byArea = {};
    for (const [, st] of selectAllStores(state)) {
      byProvince[st.provinceCode] = (byProvince[st.provinceCode] || 0) + 1;
      const k = `${st.provinceCode}|${st.district}`;
      byArea[k] = (byArea[k] || 0) + 1;
    }
    return { byProvince, byArea };
  }, [state]);

  const list = useMemo(() => {
    const found = searchProvinces(query);
    // Tỉnh/thành đã có quán lên trước, giữ thứ tự gốc trong từng nhóm.
    return [...found.filter((p) => counts.byProvince[p.code]), ...found.filter((p) => !counts.byProvince[p.code])];
  }, [query, counts]);

  const pickNear = (radiusKm) => {
    setAreaPreference({ mode: 'near', radiusKm });
    if (location.status === 'gps') return onClose();
    setAwaitGps(true);
    requestUserLocation({ force: true });
  };
  const pickProvince = (code, area = null) => {
    setAreaPreference({ mode: 'province', provinceCode: code, area });
    onClose();
  };

  const p = provinceCode && PROVINCE_BY_CODE[provinceCode];
  const nearOn = pref.mode === 'near';
  const locating = location.status === 'locating';

  return createPortal(
    <div className="fixed inset-0 z-[60] text-ink">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <section role="dialog" aria-modal="true" aria-labelledby="loc-title" className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl bg-surface shadow-2xl md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[440px] md:rounded-l-3xl md:rounded-tr-none">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          {p && (
            <button type="button" onClick={() => setProvinceCode(null)} aria-label="Quay lại danh sách tỉnh/thành" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface2">
              <ChevronLeft size={22} />
            </button>
          )}
          <h2 id="loc-title" className="flex-1 text-xl font-bold">{p ? p.short : 'Chọn khu vực'}</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Đóng" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-surface2">
            <X size={22} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-4">
          {!p ? (
            <>
              <section aria-labelledby="near-title" className="rounded-2xl border border-line p-3">
                <h3 id="near-title" className="flex items-center gap-2 font-bold">
                  {locating ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : location.status === 'gps' ? <LocateFixed size={18} className="text-brand-text" aria-hidden="true" /> : <Crosshair size={18} aria-hidden="true" />}
                  Gần tôi
                </h3>
                <p className="mt-0.5 text-sm text-muted">
                  {locating ? 'Đang lấy vị trí…' : location.status === 'gps' ? 'Tìm quán quanh vị trí hiện tại của bạn trên toàn quốc.' : GPS_NOTE[location.status] ?? 'Cho phép vị trí để tìm quán gần bạn nhất trên toàn quốc.'}
                </p>
                <div role="group" aria-label="Bán kính tìm quán" className="mt-2 flex flex-wrap gap-2">
                  {RADIUS_OPTIONS.map((r) => (
                    <button key={r} type="button" aria-pressed={nearOn && pref.radiusKm === r} onClick={() => pickNear(r)}
                      className={`chip ${nearOn && pref.radiusKm === r ? 'border-brand bg-brand text-white' : ''}`}>{r} km</button>
                  ))}
                </div>
              </section>

              <label className="relative mt-4 block">
                <span className="sr-only">Tìm tỉnh / thành phố</span>
                <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input type="search" className="field pl-10" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm tỉnh/thành (vd: Đà Nẵng, Bình Dương)" autoComplete="off" />
              </label>
              <p className="mt-2 text-[13px] text-muted">34 tỉnh, thành phố theo địa giới mới từ 01/07/2025. Gõ tên tỉnh cũ (vd: Bình Dương) cũng tìm được.</p>

              <ul className="mt-2 divide-y divide-line" aria-label="Tỉnh / thành phố">
                {list.map((pr) => {
                  const n = counts.byProvince[pr.code] || 0;
                  const on = pref.mode === 'province' && pref.provinceCode === pr.code;
                  return (
                    <li key={pr.code}>
                      <button type="button" onClick={() => setProvinceCode(pr.code)} className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left">
                        <MapPin size={18} className={on ? 'text-brand-text' : 'text-muted'} aria-hidden="true" />
                        <span className="flex-1">
                          <span className={`block font-semibold ${on ? 'text-brand-text' : ''}`}>{pr.short}</span>
                          {pr.merged && <span className="block text-[13px] text-muted">gồm cả {pr.merged}</span>}
                        </span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold ${n ? 'bg-brand-soft text-brand-text' : 'bg-surface2 text-muted'}`}>{n ? `${n} quán` : 'Sắp có'}</span>
                        <ChevronRight size={18} className="text-muted" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
                {list.length === 0 && <li className="py-6 text-center text-muted">Không tìm thấy tỉnh/thành “{query}”.</li>}
              </ul>
            </>
          ) : (
            <ul className="divide-y divide-line" aria-label={`Khu vực trong ${p.short}`}>
              <li>
                <button type="button" onClick={() => pickProvince(p.code)} className="flex min-h-[52px] w-full items-center gap-3 py-2 text-left font-bold">
                  <MapPin size={18} className="text-brand-text" aria-hidden="true" />
                  <span className="flex-1">Toàn bộ {p.short}</span>
                  <span className="text-[13px] text-muted">{counts.byProvince[p.code] || 0} quán</span>
                </button>
              </li>
              {p.areas.map((a) => {
                const n = counts.byArea[`${p.code}|${a}`] || 0;
                return (
                  <li key={a}>
                    <button type="button" onClick={() => pickProvince(p.code, a)} className="flex min-h-[48px] w-full items-center gap-3 py-2 pl-7 text-left">
                      <span className="flex-1">{a}</span>
                      <span className={`text-[13px] ${n ? 'font-bold text-brand-text' : 'text-muted'}`}>{n ? `${n} quán` : 'Sắp có'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
