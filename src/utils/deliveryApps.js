// "Nhờ Shipper lấy hộ" — 0đ phí API: KHÔNG gọi API của Grab/Ahamove. Khách tự đặt xe trong app giao hàng
// của họ (tự trả phí ship), BlindBag chỉ chuẩn bị sẵn thông tin để dán vào và mở nhanh app/bản đồ.
import { directionsUrl, fromMinutes, toMinutes } from './timeAndFormat.js';
import { isNative } from './platform.js';

/** Tài xế cần đến quán trước giờ hết nhận ít nhất chừng này phút (thời gian xe chạy tới + xếp hàng tại quầy). */
export const SHIPPER_BUFFER_MIN = 20;

/**
 * Ứng dụng giao hàng. Mở app bằng URL scheme nếu máy đã cài, không được thì mở trang web của dịch vụ.
 * Android Chrome dùng intent:// (có sẵn cơ chế tự chuyển sang trang web khi chưa cài app).
 */
export const DELIVERY_APPS = {
  grab: {
    label: 'Mở Grab',
    scheme: 'grab://open',
    androidPackage: 'com.grabtaxi.passenger',
    webUrl: 'https://www.grab.com/vn/express/',
  },
  ahamove: {
    label: 'Mở Ahamove',
    scheme: 'ahamove://',
    androidPackage: 'com.ahamove.user',
    webUrl: 'https://www.ahamove.com/',
  },
};

const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent);
const isAndroid = () => /Android/i.test(ua());
const isIOS = () => /iPhone|iPad|iPod/i.test(ua()) || (/Macintosh/.test(ua()) && navigator.maxTouchPoints > 1);
export const isMobileDevice = () => isNative() || isAndroid() || isIOS();

/** Địa chỉ đầy đủ để tài xế tìm đúng quán (dữ liệu quán ghi tới quận/phường, thêm thành phố). */
export const fullAddress = (store) => (/(TP\.?\s*HCM|Hồ Chí Minh)/i.test(store.address) ? store.address : `${store.address}, TP. Hồ Chí Minh`);

/** Link Google Maps ghim đúng vị trí quán — dán cho tài xế (miễn phí, không cần API key). */
export const placeUrl = (store) => `https://www.google.com/maps/search/?api=1&query=${store.lat},${store.lng}`;

/** Ghi chú mẫu cho tài xế. */
export const driverNote = (order) =>
  `Đơn BlindBag đã thanh toán trước - Mã đơn #${order.id} - Không ứng tiền. Đọc mã đơn cho nhân viên quầy để nhận túi.`;

/** Toàn bộ thông tin lấy hàng trong một đoạn — dán một lần vào ô ghi chú của app giao hàng. */
export function pickupSummary(order, store) {
  return [
    `Lấy hàng: ${store.name}`,
    `Địa chỉ: ${fullAddress(store)}`,
    store.phone && `SĐT quán: ${store.phone}`,
    `Mã đơn: #${order.id}`,
    `Giờ nhận: ${order.pickupFrom} – ${order.pickupTo}`,
    `Bản đồ: ${placeUrl(store)}`,
    `Ghi chú: ${driverNote(order)}`,
  ].filter(Boolean).join('\n');
}

/**
 * Khung giờ nên đặt tài xế (theo giây trong ngày `now`).
 * state: 'early'   chưa tới giờ quán giao túi → tài xế nên đến sau pickupFrom
 *        'ok'      đặt ngay là kịp
 *        'urgent'  sát giờ, tài xế có thể không kịp
 *        'closed'  đã hết giờ nhận
 */
export function shipperTiming(order, now) {
  const from = toMinutes(order.pickupFrom) * 60;
  const to = toMinutes(order.pickupTo) * 60;
  const bookBy = to - SHIPPER_BUFFER_MIN * 60;
  const state = now >= to ? 'closed' : now >= bookBy ? 'urgent' : now < from - SHIPPER_BUFFER_MIN * 60 ? 'early' : 'ok';
  return { state, bookBy: fromMinutes(Math.max(0, Math.floor(bookBy / 60))), minutesLeft: Math.max(0, Math.floor((to - now) / 60)) };
}

/** Chỉ đường Google Maps tới quán (gửi cho tài xế hoặc mở để xem đường). */
export const driverDirectionsUrl = (store) => directionsUrl(store);

/**
 * Mở app giao hàng: thử app trước, sau ~1,4 giây nếu trang vẫn đang hiện (app chưa cài / không mở được) thì mở web.
 * Máy tính: mở thẳng trang web ở tab mới.
 */
export function openDeliveryApp(app) {
  if (!isMobileDevice()) {
    window.open(app.webUrl, '_blank', 'noopener,noreferrer');
    return;
  }
  if (isAndroid() && !isNative()) {
    const path = app.scheme.replace(/^[a-z]+:\/\//, '');
    const scheme = app.scheme.split(':')[0];
    window.location.href = `intent://${path}#Intent;scheme=${scheme};package=${app.androidPackage};S.browser_fallback_url=${encodeURIComponent(app.webUrl)};end`;
    return;
  }
  let left = false;
  const onHide = () => { if (document.visibilityState === 'hidden') left = true; };
  document.addEventListener('visibilitychange', onHide);
  setTimeout(() => {
    document.removeEventListener('visibilitychange', onHide);
    if (!left && document.visibilityState === 'visible') window.open(app.webUrl, '_blank', 'noopener,noreferrer');
  }, 1400);
  window.location.href = app.scheme;
}

/** Sao chép vào bộ nhớ tạm; WebView cũ / trang không an toàn → dùng execCommand. Trả về true nếu thành công. */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext !== false) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* thử cách dự phòng bên dưới */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
