// Nhận biết chạy trong app native (Capacitor: Android/iOS) hay trình duyệt web.
//
// Trong app native, cầu nối của Capacitor tiêm sẵn `window.Capacitor` (chính là đối tượng `Capacitor`
// mà @capacitor/core export) TRƯỚC khi bất kỳ script nào chạy, với isNativePlatform() / getPlatform() /
// isPluginAvailable(). Đọc trực tiếp đối tượng đó thay vì import @capacitor/core giúp bản web nhẹ hơn ~10 kB
// (core chỉ được tải trong chunk của các plugin, khi thật sự chạy native). Trên web: không có → 'web'.
const cap = () => (typeof window !== 'undefined' ? window.Capacitor : undefined);
const Capacitor = {
  isNativePlatform: () => !!cap()?.isNativePlatform?.(),
  getPlatform: () => cap()?.getPlatform?.() ?? 'web',
  isPluginAvailable: (name) => !!cap()?.isPluginAvailable?.(name),
};

/** true khi đang chạy trong ứng dụng Android/iOS đóng gói bằng Capacitor. */
export function isNative() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** 'ios' | 'android' | 'web' */
export function getPlatform() {
  try {
    return Capacitor.getPlatform();
  } catch {
    return 'web';
  }
}

/** Plugin native có sẵn trên thiết bị này không (vd: 'Geolocation', 'PushNotifications'). */
export function hasNativePlugin(name) {
  return isNative() && Capacitor.isPluginAvailable(name);
}

/**
 * Khởi tạo giao diện native một lần lúc mở app: thanh trạng thái theo màu thương hiệu,
 * ẩn màn hình chờ khi React đã vẽ xong. Plugin được tải động nên không làm nặng bản web.
 */
export async function initNativeShell() {
  if (!isNative()) return;
  document.documentElement.classList.add('is-native', `platform-${getPlatform()}`);
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setStyle({ style: Style.Dark });
    if (getPlatform() === 'android') await StatusBar.setBackgroundColor({ color: '#134E4A' });
  } catch { /* plugin chưa cài trên thiết bị → bỏ qua */ }
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide({ fadeOutDuration: 250 });
  } catch { /* bỏ qua */ }
}
