// Vị trí người dùng để tính khoảng cách tới quán (Haversine, không gọi API).
// - App Android/iOS: dùng plugin @capacitor/geolocation (hộp thoại quyền của hệ điều hành).
// - Web: navigator.geolocation (trình duyệt hỏi quyền). Chỉ hỏi khi người dùng mở màn hình Khám phá.
// - Từ chối quyền / trình duyệt không hỗ trợ / hết thời gian chờ → dùng DEFAULT_LOCATION (trung tâm Quận 1).
// - Tọa độ chỉ giữ trong bộ nhớ của tab, KHÔNG ghi vào localStorage "blindbag_goldhour_v1" (dữ liệu nhạy cảm).
import { useEffect, useSyncExternalStore } from 'react';
import { DEFAULT_LOCATION } from '../data/mockData.js';
import { hasNativePlugin } from '../utils/platform.js';

/**
 * status:
 *   'default'     chưa hỏi vị trí, đang dùng vị trí mặc định
 *   'locating'    đang chờ GPS (vẫn hiển thị khoảng cách theo vị trí trước đó)
 *   'gps'         đã có vị trí thật của người dùng
 *   'denied'      người dùng từ chối quyền vị trí → vị trí mặc định
 *   'error'       không lấy được (hết thời gian chờ, mất tín hiệu…) → vị trí mặc định
 *   'unsupported' trình duyệt không có Geolocation → vị trí mặc định
 *   'insecure'    trang không chạy HTTPS (trình duyệt chặn định vị) → vị trí mặc định
 */
const DEFAULT_SNAPSHOT = Object.freeze({ lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng, label: DEFAULT_LOCATION.label, status: 'default', accuracy: null });

const GEO_OPTS = { enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 };

let snapshot = DEFAULT_SNAPSHOT;
let asked = false;
const listeners = new Set();

function update(next) {
  snapshot = Object.freeze({ ...snapshot, ...next });
  listeners.forEach((fn) => fn());
}

/** Hỏi vị trí GPS. Mặc định chỉ hỏi một lần mỗi phiên; `force` để người dùng chủ động bấm cập nhật. */
export function requestUserLocation({ force = false } = {}) {
  if (asked && !force) return;
  asked = true;
  if (hasNativePlugin('Geolocation')) {
    locateNative();
    return;
  }
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    update({ ...DEFAULT_SNAPSHOT, status: 'insecure' }); // Geolocation chỉ chạy trên HTTPS (hoặc localhost)
    return;
  }
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    update({ ...DEFAULT_SNAPSHOT, status: 'unsupported' });
    return;
  }
  update({ status: 'locating' });
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => update({ lat: coords.latitude, lng: coords.longitude, label: 'Vị trí của bạn', status: 'gps', accuracy: coords.accuracy }),
    (err) => update({ ...DEFAULT_SNAPSHOT, status: err?.code === 1 ? 'denied' : 'error' }),
    GEO_OPTS,
  );
}

/** GPS trên app native. Plugin tải động (chunk riêng) để bản web không phải tải. Lỗi plugin → thử API trình duyệt. */
async function locateNative() {
  update({ status: 'locating' });
  try {
    const { Geolocation } = await import('@capacitor/geolocation');
    let perm = await Geolocation.checkPermissions();
    if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') perm = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
    if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
      update({ ...DEFAULT_SNAPSHOT, status: 'denied' });
      return;
    }
    const { coords } = await Geolocation.getCurrentPosition(GEO_OPTS);
    update({ lat: coords.latitude, lng: coords.longitude, label: 'Vị trí của bạn', status: 'gps', accuracy: coords.accuracy });
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    // Tắt dịch vụ định vị / từ chối quyền → báo đúng trạng thái, còn lại coi là lỗi tạm thời.
    update({ ...DEFAULT_SNAPSHOT, status: /denied|permission/.test(msg) ? 'denied' : 'error' });
  }
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const getSnapshot = () => snapshot;
const getServerSnapshot = () => DEFAULT_SNAPSHOT;

/**
 * Đọc vị trí hiện tại ({ lat, lng, label, status, accuracy }).
 * @param {{ request?: boolean }} opts request = true → tự hỏi GPS (một lần mỗi phiên) khi component hiển thị.
 */
export function useUserLocation({ request = false } = {}) {
  useEffect(() => {
    if (request) requestUserLocation();
  }, [request]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

