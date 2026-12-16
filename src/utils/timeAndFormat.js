// Tiện ích thuần (không phụ thuộc React): định dạng tiền/số kiểu Việt Nam, giờ HH:mm và khung nhận túi,
// đồng hồ mô phỏng phục vụ kiểm thử, mốc 15 phút cuối và chỉ số tác động ước tính.
import { CO2_PER_BAG_KG, PICKUP_WINDOWS } from '../data/mockData.js';

/* ------------------------------------------------------------------ */
/* Định dạng                                                           */
/* ------------------------------------------------------------------ */

/** 49000 → "49.000đ" */
export const formatVnd = (n) => `${Math.round(n).toLocaleString('vi-VN')}đ`; // 45000 → "45.000đ"
/** 1.25 → "1,3" (dấu phẩy thập phân kiểu Việt Nam) */
export const formatNumber = (n, digits = 1) => n.toLocaleString('vi-VN', { maximumFractionDigits: digits });

/** Bỏ dấu tiếng Việt để tìm kiếm "banh mi" vẫn ra "Bánh mì". */
export const normalizeVi = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

export const discountPercent = (bag) => Math.round(100 - (bag.price / bag.originalPrice) * 100);

/* ------------------------------------------------------------------ */
/* Khoảng cách & chỉ đường (miễn phí, không gọi API trả phí)           */
/* ------------------------------------------------------------------ */

const EARTH_RADIUS_KM = 6371.0088; // bán kính trung bình của Trái Đất (IUGG)
const toRad = (deg) => (deg * Math.PI) / 180;

/**
 * Khoảng cách đường chim bay (km) giữa 2 điểm {lat, lng} theo công thức Haversine.
 * Tính ngay trên trình duyệt nên không tốn lượt gọi Distance Matrix / Routes API.
 * Đường đi thực tế thường dài hơn khoảng 1,2–1,4 lần trong nội thành.
 */
export function haversineKm(from, to) {
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 0.432 → "450 m" · 1.25 → "1,3 km" · 12.4 → "12 km" */
export function formatDistance(km) {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${formatNumber(km, km < 10 ? 1 : 0)} km`;
}

/**
 * Link chỉ đường chuẩn của Google Maps (Maps URLs): mở app/web Google Maps với điểm đến là tọa độ quán,
 * điểm xuất phát là vị trí hiện tại của người dùng. Hoàn toàn miễn phí, không cần API key và
 * KHÔNG gọi Directions/Routes API.
 */
export const directionsUrl = (store) => `https://www.google.com/maps/dir/?api=1&destination=${store.lat},${store.lng}`;

/** Thứ trong tuần theo kiểu Việt Nam: 0 = Thứ 2 … 6 = Chủ nhật. */
export const todayIndex = () => (new Date().getDay() + 6) % 7;

/* ------------------------------------------------------------------ */
/* Giờ HH:mm & khung nhận túi                                          */
/* ------------------------------------------------------------------ */

/** "19:30" → 1170 (phút trong ngày) */
export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
/** 1170 → "19:30" */
export const fromMinutes = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/**
 * Chuẩn hóa giờ về "HH:mm". Nhận cả kiểu viết thường gặp ở VN:
 * "7:30" → "07:30", "19h30" → "19:30", "19h" → "19:00", "19.30" → "19:30", "19:30:00" → "19:30".
 * Trả về null nếu không hợp lệ.
 */
export function normalizeTime(value) {
  if (typeof value !== 'string') return null;
  const m = value.trim().toLowerCase().match(/^(\d{1,2})\s*(?:[:h.]\s*(\d{1,2})?)?(?::\d{1,2})?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] === undefined ? 0 : Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/** Chuẩn hóa một khung nhận; khung lỗi hoặc giờ kết thúc ≤ giờ bắt đầu thì dùng `fallback`. */
export function normalizeRange(from, to, fallback = { from: '19:00', to: '21:00' }) {
  const f = normalizeTime(from);
  const t = normalizeTime(to);
  if (!f || !t || toMinutes(f) >= toMinutes(t)) return { ...fallback };
  return { from: f, to: t };
}

/**
 * Suất khớp mốc lọc khi hai khoảng giờ GIAO NHAU (kể cả nằm trọn bên trong):
 *   bắt đầu của suất < kết thúc của mốc  VÀ  kết thúc của suất > bắt đầu của mốc.
 * Dùng dấu "<" chặt nên chỉ chạm biên (suất 18:00–19:30 với mốc 16:00–18:00) không tính.
 */
export function matchesWindow(bag, windowId) {
  const w = PICKUP_WINDOWS.find((x) => x.id === windowId);
  if (!w || w.id === 'all') return true;
  return toMinutes(bag.pickupFrom) < toMinutes(w.to) && toMinutes(bag.pickupTo) > toMinutes(w.from);
}

export const windowById = (id) => PICKUP_WINDOWS.find((w) => w.id === id) ?? PICKUP_WINDOWS[0];

/* ------------------------------------------------------------------ */
/* Đồng hồ mô phỏng (chỉ phục vụ kiểm thử, không đổi giờ thiết bị)     */
/* time = { mode: 'sim' | 'real', baseSec, baseMs }; thời gian tính bằng GIÂY trong ngày (0 – 86399). */
/* ------------------------------------------------------------------ */

export const DAY_END = 24 * 3600 - 1;
const MAX_RESUME_GAP_MS = 30 * 60 * 1000; // mở lại sau quá 30 phút thì đồng hồ mô phỏng chỉ chạy thêm tối đa 30 phút

const clampSec = (s) => Math.min(DAY_END, Math.max(0, Math.floor(s)));

export function realNowSec(date = new Date()) {
  return date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
}

/** Giây hiện tại theo cấu hình time = { mode, baseSec, baseMs }. */
export function nowSec(time, ms = Date.now()) {
  if (time?.mode === 'real') return realNowSec(new Date(ms));
  return clampSec(time.baseSec + (ms - time.baseMs) / 1000);
}

export const simTime = (sec, ms = Date.now()) => ({ mode: 'sim', baseSec: clampSec(sec), baseMs: ms });
export const realTime = () => ({ mode: 'real', baseSec: 0, baseMs: 0 });

/** Khi tải lại trang: đồng hồ mô phỏng chạy tiếp (F5 không làm lùi giờ), nhưng không nhảy quá 30 phút. */
export function resumeTime(time, ms = Date.now()) {
  if (time?.mode !== 'sim') return time;
  const elapsed = Math.min(Math.max(0, ms - time.baseMs), MAX_RESUME_GAP_MS);
  return simTime(time.baseSec + elapsed / 1000, ms);
}

/** "mm:ss" (hoặc "h:mm:ss" nếu ≥ 1 giờ) cho đồng hồ đếm ngược. */
export function formatCountdown(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${String(m).padStart(2, '0')}:${ss}`;
}

/** 67500 → "18:45:00" */
export const formatClock = (sec) =>
  [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':');

/* ------------------------------------------------------------------ */
/* Mốc 15 phút cuối                                                    */
/* ------------------------------------------------------------------ */

/** Mốc cảnh báo sát giờ: còn ≤ 15 phút trước khi khung nhận kết thúc. */
export const PICKUP_WARN_SEC = 15 * 60;

/** Giây còn lại tới khi khung nhận của đơn kết thúc (âm = đã quá giờ). */
export const remainingSec = (order, now) => toMinutes(order.pickupTo) * 60 - now;

/** Dưới 5 phút: nhấn mạnh hơn nữa (viền đỏ, chữ đậm). */
export const PICKUP_CRITICAL_SEC = 5 * 60;

/**
 * Giai đoạn nhận túi của một đơn đang chờ tại thời điểm `now` (giây):
 *   before   — chưa tới giờ mở khung nhận
 *   open     — đang trong khung, còn > 15 phút
 *   soon     — còn ≤ 15 phút · critical — còn ≤ 5 phút
 *   expired  — đã quá giờ nhận
 */
export function pickupPhase(order, now) {
  const left = remainingSec(order, now);
  const untilOpen = toMinutes(order.pickupFrom) * 60 - now;
  if (left <= 0) return { phase: 'expired', left, untilOpen };
  if (left <= PICKUP_WARN_SEC) return { phase: left <= PICKUP_CRITICAL_SEC ? 'critical' : 'soon', left, untilOpen };
  if (untilOpen > 0) return { phase: 'before', left, untilOpen };
  return { phase: 'open', left, untilOpen };
}

/* ------------------------------------------------------------------ */
/* Chỉ số tác động ước tính                                            */
/* ------------------------------------------------------------------ */

/**
 * Từ danh sách đơn đã hoàn tất: số túi, tiền đã trả, giá gốc, tiền tiết kiệm và CO₂e tránh được
 * (hệ số minh họa CO2_PER_BAG_KG kg/túi, không phải số đo thực tế).
 */
export function calcImpact(doneOrders) {
  const bags = doneOrders.reduce((s, o) => s + o.qty, 0);
  const paid = doneOrders.reduce((s, o) => s + o.unitPrice * o.qty, 0);
  const original = doneOrders.reduce((s, o) => s + o.originalPrice * o.qty, 0);
  return { bags, paid, original, saved: original - paid, co2: bags * CO2_PER_BAG_KG };
}
