// Nạp Google Maps JavaScript API theo yêu cầu (lazy) để tiết kiệm quota.
// - Script CHỈ được chèn khi người dùng bấm sang chế độ "Bản đồ" ở màn hình Khám phá.
//   Mỗi lần nạp map tính 1 lượt "Dynamic Maps"; xem danh sách, chỉ đường, tính khoảng cách đều không tốn lượt.
// - Gọi nhiều lần chỉ chèn script một lần; nạp lỗi (mạng, trình chặn quảng cáo) thì lần sau được thử lại.
// - Key đọc từ biến môi trường lúc build: VITE_GOOGLE_MAPS_API_KEY (xem .env.example).
//   Key Maps JS luôn lộ ra phía trình duyệt, nên BẮT BUỘC giới hạn HTTP referrer + quota trên Google Cloud.

const CALLBACK = '__blindbagMapsReady';

/** Key Google Maps (chuỗi rỗng nếu chưa cấu hình). */
export const getMapsApiKey = () => String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

/**
 * Map ID dùng cho Advanced Markers (ghim HTML hiển thị giá).
 * "DEMO_MAP_ID" là Map ID dùng thử miễn phí của Google; khi chạy thật nên tạo Map ID riêng (cũng miễn phí)
 * trong Google Cloud Console → Google Maps Platform → Map management.
 */
export const getMapId = () => String(import.meta.env.VITE_GOOGLE_MAPS_MAP_ID ?? '').trim() || 'DEMO_MAP_ID';

export class MapsLoadError extends Error {
  /** @param {'missing-key'|'network'|'auth'} code */
  constructor(code, message) {
    super(message);
    this.name = 'MapsLoadError';
    this.code = code;
  }
}

let loading = null;
let authFailed = false;
const authListeners = new Set();

// Google gọi hàm toàn cục này khi key sai, API chưa bật, chưa bật thanh toán hoặc tên miền không nằm trong HTTP referrer cho phép.
function installAuthHook() {
  if (typeof window === 'undefined' || window.gm_authFailure) return;
  window.gm_authFailure = () => {
    authFailed = true;
    authListeners.forEach((fn) => fn());
  };
}

/** Theo dõi lỗi xác thực key (có thể xảy ra SAU khi script đã nạp xong). Trả về hàm hủy theo dõi. */
export function onMapsAuthFailure(fn) {
  authListeners.add(fn);
  if (authFailed) fn();
  return () => authListeners.delete(fn);
}

export const isMapsScriptRequested = () => loading !== null;

/** Nạp Maps JS API và trả về `google.maps` (đã có importLibrary). */
export function loadGoogleMaps() {
  if (typeof window === 'undefined') return Promise.reject(new MapsLoadError('network', 'Không có trình duyệt.'));
  if (authFailed) return Promise.reject(new MapsLoadError('auth', 'Google Maps từ chối API key.'));
  if (window.google?.maps?.importLibrary) return Promise.resolve(window.google.maps);
  if (loading) return loading;

  const key = getMapsApiKey();
  if (!key) return Promise.reject(new MapsLoadError('missing-key', 'Chưa cấu hình VITE_GOOGLE_MAPS_API_KEY.'));

  installAuthHook();
  loading = new Promise((resolve, reject) => {
    const params = new URLSearchParams({ key, v: 'weekly', loading: 'async', callback: CALLBACK, language: 'vi', region: 'VN' });
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.dataset.blindbagMaps = '';
    window[CALLBACK] = () => {
      delete window[CALLBACK];
      resolve(window.google.maps);
    };
    script.onerror = () => {
      delete window[CALLBACK];
      script.remove();
      loading = null; // cho phép bấm "Thử lại"
      reject(new MapsLoadError('network', 'Không tải được Google Maps.'));
    };
    document.head.append(script);
  });
  return loading;
}
