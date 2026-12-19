// Khu vực khách đang xem ở màn Khám phá — lưu riêng trong localStorage "blindbag_area_v1"
// (không nằm trong state nghiệp vụ, "Đặt lại dữ liệu mẫu" không làm mất thành phố khách đã chọn).
//
//   { mode: 'near', radiusKm }                       → quán trong bán kính quanh GPS của khách (toàn quốc)
//   { mode: 'province', provinceCode, area|null }    → quán trong một tỉnh/thành (+ khu vực quận/huyện)
//   auto: true                                       → khách chưa tự chọn: có GPS thì tự chuyển sang "Gần tôi"
//
// Tọa độ GPS KHÔNG lưu ở đây (xem useUserLocation): chỉ lưu lựa chọn khu vực.
import { useSyncExternalStore } from 'react';
import { DEFAULT_PROVINCE_CODE, PROVINCE_BY_CODE, nearestProvince } from '../data/vietnamLocations.js';

export const AREA_KEY = 'blindbag_area_v1';
export const RADIUS_OPTIONS = [2, 5, 10, 20, 50];
export const DEFAULT_RADIUS_KM = 5;
const DEFAULT_AREA = Object.freeze({ mode: 'province', provinceCode: DEFAULT_PROVINCE_CODE, area: null, radiusKm: DEFAULT_RADIUS_KM, auto: true });

function sanitize(v) {
  if (!v || typeof v !== 'object') return DEFAULT_AREA;
  const provinceCode = PROVINCE_BY_CODE[v.provinceCode] ? v.provinceCode : DEFAULT_PROVINCE_CODE;
  const areas = PROVINCE_BY_CODE[provinceCode].areas;
  return Object.freeze({
    mode: v.mode === 'near' ? 'near' : 'province',
    provinceCode,
    area: typeof v.area === 'string' && areas.includes(v.area) ? v.area : null,
    radiusKm: RADIUS_OPTIONS.includes(v.radiusKm) ? v.radiusKm : DEFAULT_RADIUS_KM,
    auto: v.auto === true,
  });
}

function read() {
  try {
    return sanitize(JSON.parse(window.localStorage.getItem(AREA_KEY) || 'null'));
  } catch {
    return DEFAULT_AREA;
  }
}

let snapshot = null;
const listeners = new Set();
const get = () => (snapshot ??= typeof window === 'undefined' ? DEFAULT_AREA : read());

/** Đổi khu vực (người dùng tự chọn → tắt chế độ tự động) và lưu localStorage. */
export function setAreaPreference(patch) {
  snapshot = sanitize({ ...get(), auto: false, ...patch });
  try {
    window.localStorage.setItem(AREA_KEY, JSON.stringify(snapshot));
  } catch { /* bộ nhớ bị chặn: vẫn dùng được trong phiên */ }
  listeners.forEach((fn) => fn());
}

const subscribe = (fn) => {
  listeners.add(fn);
  const onStorage = (e) => {
    if (e.key !== AREA_KEY) return;
    snapshot = null;
    fn();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
};

export const useAreaPreference = () => useSyncExternalStore(subscribe, get, () => DEFAULT_AREA);

/**
 * Khu vực thực tế để lọc + gốc tính khoảng cách, từ lựa chọn đã lưu và vị trí GPS hiện có.
 * @returns {{ kind: 'near'|'province', origin: {lat,lng,label}, radiusKm?: number, provinceCode: string,
 *            area: string|null, label: string, placeName: string, needsGps: boolean }}
 */
export function resolveArea(pref, location) {
  const gps = location?.status === 'gps';
  const wantsNear = pref.mode === 'near' || (pref.auto && gps);
  if (wantsNear && gps) {
    const near = nearestProvince(location.lat, location.lng);
    return {
      kind: 'near', origin: location, radiusKm: pref.radiusKm, provinceCode: near.code, area: null,
      label: `Gần tôi (${pref.radiusKm} km)`, placeName: `khu vực quanh bạn (${near.short})`, needsGps: false,
    };
  }
  const p = PROVINCE_BY_CODE[pref.provinceCode];
  // Có GPS và đang đứng trong tỉnh đã chọn → khoảng cách tính từ vị trí thật; không thì từ trung tâm tỉnh/thành.
  const inside = gps && nearestProvince(location.lat, location.lng).code === p.code;
  const origin = inside ? location : { lat: p.center[0], lng: p.center[1], label: `trung tâm ${p.short}` };
  return {
    kind: 'province', origin, provinceCode: p.code, area: pref.area,
    label: pref.area ? `${pref.area}, ${p.short}` : p.short,
    placeName: pref.area ? `${pref.area} (${p.short})` : p.short,
    needsGps: pref.mode === 'near' && !gps,
  };
}
