// Thông báo đẩy (FCM trên Android, APNs trên iOS) qua @capacitor/push-notifications.
// Mục đích: nhắc khách "còn 15 phút nữa hết giờ nhận túi" kể cả khi app đang đóng.
//
// - Chỉ chạy trên app native; trên web mọi hàm là no-op (bản web đã có thông báo trong app).
// - Hỏi quyền ĐÚNG NGỮ CẢNH: sau lần đặt túi thành công đầu tiên (Apple/Google khuyến nghị
//   không hỏi ngay khi mở app). Hỏi tối đa một lần; người dùng đổi ý trong Cài đặt hệ thống.
// - device_token được lưu cục bộ rồi gửi lên Supabase bằng RPC `register_device`
//   (bảng user_devices, xem supabase/account_deletion_rpc.sql) khi đã cấu hình
//   VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY và người dùng đã đăng nhập (có access token).
//   Server (cron + Edge Function) mới là bên gửi nhắc 15 phút; app không tự hẹn giờ.
import { getPlatform, hasNativePlugin } from '../utils/platform.js';

const ASKED_KEY = 'blindbag_push_asked';
const TOKEN_KEY = 'blindbag_push_token';

let listenersReady = false;

const supabaseUrl = () => String(import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const supabaseAnonKey = () => String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/** Token đã đăng ký trên máy này (hoặc null). */
export function getStoredDeviceToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/**
 * Gửi token lên Supabase. accessToken là JWT của người dùng đã đăng nhập (RLS gắn token với auth.uid()).
 * Trả về true nếu server nhận; false nếu chưa cấu hình / chưa đăng nhập / lỗi mạng (sẽ thử lại lần sau).
 */
export async function syncDeviceToken(accessToken, token = getStoredDeviceToken()) {
  const url = supabaseUrl();
  const anon = supabaseAnonKey();
  if (!url || !anon || !accessToken || !token) return false;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/register_device`, {
      method: 'POST',
      headers: { apikey: anon, Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token, p_platform: getPlatform() }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function setupListeners(PushNotifications, onNotificationTap) {
  if (listenersReady) return;
  listenersReady = true;
  await PushNotifications.addListener('registration', ({ value }) => {
    try {
      localStorage.setItem(TOKEN_KEY, value);
    } catch { /* bộ nhớ bị chặn: vẫn dùng được trong phiên */ }
    window.dispatchEvent(new CustomEvent('blindbag:push-token', { detail: value }));
  });
  await PushNotifications.addListener('registrationError', () => {
    /* thiếu google-services.json (Android) hoặc chưa bật Push capability (iOS) → bỏ qua, app vẫn chạy */
  });
  // Người dùng chạm vào thông báo → mở đúng màn hình (vd. data.route = '#app-orders').
  await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
    const route = notification?.data?.route;
    if (typeof route === 'string' && /^#[a-z-]+$/.test(route)) window.location.hash = route;
    onNotificationTap?.(notification);
  });
}

/**
 * Hỏi quyền thông báo (một lần) và đăng ký nhận token. Gọi sau khi đặt túi thành công.
 * @returns {Promise<'granted'|'denied'|'skipped'>}
 */
export async function enablePushReminders({ force = false, onNotificationTap } = {}) {
  if (!hasNativePlugin('PushNotifications')) return 'skipped';
  try {
    if (!force && localStorage.getItem(ASKED_KEY)) {
      // Đã hỏi trước đó: nếu đã cho phép thì đăng ký lại để lấy token mới nhất (token có thể đổi).
      const { PushNotifications } = await import('@capacitor/push-notifications');
      const perm = await PushNotifications.checkPermissions();
      if (perm.receive !== 'granted') return 'denied';
      await setupListeners(PushNotifications, onNotificationTap);
      await PushNotifications.register();
      return 'granted';
    }
    localStorage.setItem(ASKED_KEY, '1');
  } catch { /* localStorage bị chặn: vẫn tiếp tục hỏi */ }
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') perm = await PushNotifications.requestPermissions();
    if (perm.receive !== 'granted') return 'denied';
    await setupListeners(PushNotifications, onNotificationTap);
    await PushNotifications.register();
    return 'granted';
  } catch {
    return 'denied';
  }
}

/** Gỡ token khỏi máy (dùng khi xóa tài khoản / đăng xuất). */
export async function unregisterPush() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ASKED_KEY);
  } catch { /* bỏ qua */ }
  if (!hasNativePlugin('PushNotifications')) return;
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    await PushNotifications.removeAllListeners();
    await PushNotifications.unregister();
    listenersReady = false;
  } catch { /* bỏ qua */ }
}
