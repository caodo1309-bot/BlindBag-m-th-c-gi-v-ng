// Điều hướng giữa 2 góc nhìn trong cùng một SPA: Trang giới thiệu (landing) và Demo App (app).
// Nguồn sự thật là state.ui.view / ui.mode / ui.tab (lưu trong localStorage "blindbag_goldhour_v1").
// URL hash chỉ là "tấm gương" của state để chia sẻ link, F5 và nút Back/Forward của trình duyệt:
//
//   #landing            → Trang giới thiệu (hoặc hash của một mục trên landing, ví dụ #cau-hoi)
//   #app                → Demo · Khách hàng · Khám phá
//   #app-orders         → Demo · Khách hàng · Đơn của tôi
//   #app-impact         → Demo · Khách hàng · Tác động của tôi
//   #app-wallet         → Demo · Khách hàng · Ví BlindBag
//   #app-merchant       → Demo · Cửa hàng (MyStore) · Hôm nay
//   #app-merchant-products / -orders / -settings → MyStore · Sản phẩm & Giá / Đơn hàng tại quầy / Ví & Cài đặt quán
//
// Link cũ vẫn chạy: #cua-hang, #mystore, #kham-pha, #khach-hang, #don-cua-toi, #tac-dong,
// và dạng query ?mode=customer|merchant&tab=explore|orders|impact (app.html cũ chuyển hướng về đây).

export const VIEWS = ['landing', 'app'];
const TABS = ['explore', 'orders', 'wallet', 'impact'];
export const MERCHANT_TABS = ['today', 'products', 'orders', 'settings'];
const MERCHANT_HASH = { today: '#app-merchant', products: '#app-merchant-products', orders: '#app-merchant-orders', settings: '#app-merchant-settings' };

/** id các mục trên landing: hash trùng một trong các id này vẫn là góc nhìn landing. */
export const LANDING_SECTIONS = [
  'cach-hoat-dong', 'danh-muc', 'danh-cho-cua-hang', 'dang-ky-cua-hang', 'chi-so-tac-dong', 'an-tam', 'tai-ung-dung', 'cau-hoi',
  // id của bản trang chủ trước: link cũ vẫn mở trang chủ (không có mục tương ứng thì ở đầu trang)
  'ten-goi', 'tui-dang-ban', 'nguoi-san-tui',
];

const HASH_ROUTES = {
  landing: { view: 'landing' },
  app: { view: 'app', mode: 'customer', tab: 'explore' },
  'app-orders': { view: 'app', mode: 'customer', tab: 'orders' },
  'app-impact': { view: 'app', mode: 'customer', tab: 'impact' },
  'app-wallet': { view: 'app', mode: 'customer', tab: 'wallet' },
  'app-merchant': { view: 'app', mode: 'merchant', merchantTab: 'today' },
  'app-merchant-products': { view: 'app', mode: 'merchant', merchantTab: 'products' },
  'app-merchant-orders': { view: 'app', mode: 'merchant', merchantTab: 'orders' },
  'app-merchant-settings': { view: 'app', mode: 'merchant', merchantTab: 'settings' },
  // tương thích link của bản trước
  'cua-hang': { view: 'app', mode: 'merchant', merchantTab: 'today' },
  mystore: { view: 'app', mode: 'merchant', merchantTab: 'today' },
  'khach-hang': { view: 'app', mode: 'customer', tab: 'explore' },
  'kham-pha': { view: 'app', mode: 'customer', tab: 'explore' },
  'don-cua-toi': { view: 'app', mode: 'customer', tab: 'orders' },
  'tac-dong': { view: 'app', mode: 'customer', tab: 'impact' },
};

/**
 * Đọc góc nhìn từ URL. Trả về { route, section } hoặc null nếu URL không chỉ định
 * (khi đó dùng góc nhìn đã lưu trong localStorage).
 */
export function parseLocation(loc = window.location) {
  let hash = '';
  try {
    hash = decodeURIComponent(loc.hash.replace(/^#/, '')).toLowerCase();
  } catch {
    hash = '';
  }
  if (HASH_ROUTES[hash]) return { route: HASH_ROUTES[hash] };
  if (LANDING_SECTIONS.includes(hash)) return { route: { view: 'landing' }, section: hash };
  if (!hash) {
    const q = new URLSearchParams(loc.search);
    const mode = q.get('mode');
    if (mode === 'customer' || mode === 'merchant') {
      const tab = q.get('tab');
      return { route: { view: 'app', mode, ...(mode === 'customer' ? { tab: TABS.includes(tab) ? tab : 'explore' } : {}) }, fromQuery: true };
    }
  }
  return null;
}

/** Hash chuẩn tương ứng với state hiện tại. */
export function hashFor(ui) {
  if (ui.view !== 'app') return '#landing';
  if (ui.mode === 'merchant') return MERCHANT_HASH[ui.merchantTab] ?? '#app-merchant';
  return { orders: '#app-orders', impact: '#app-impact', wallet: '#app-wallet' }[ui.tab] ?? '#app';
}

/** URL hiện tại có đang khớp state không (hash một mục landing cũng tính là khớp landing). */
export function locationMatches(ui, loc = window.location) {
  if (ui.view === 'app') return loc.hash === hashFor(ui) && !loc.search.includes('mode=');
  const parsed = parseLocation(loc);
  return !!parsed && !parsed.fromQuery && parsed.route.view === 'landing';
}

/** URL mới: giữ path, bỏ tham số mode/tab cũ (đã chuyển vào state), gắn hash chuẩn. */
export function urlFor(ui, loc = window.location) {
  const q = new URLSearchParams(loc.search);
  q.delete('mode');
  q.delete('tab');
  const search = q.toString();
  return `${loc.pathname}${search ? `?${search}` : ''}${hashFor(ui)}`;
}

/** Chỉ giữ các khóa thực sự khác để không tạo state mới (và không ghi localStorage) vô ích. */
export function diffPatch(ui, route) {
  const patch = {};
  for (const [k, v] of Object.entries(route)) if (ui[k] !== v) patch[k] = v;
  return patch;
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Cuộn lên đầu: mượt (trừ khi người dùng giảm chuyển động) hoặc tức thì. */
export function scrollToTop(smooth = true) {
  window.scrollTo({ top: 0, left: 0, behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'instant' });
}

export function scrollToSection(id, smooth = true) {
  const el = document.getElementById(id);
  if (!el) return false;
  el.scrollIntoView({ behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'instant', block: 'start' });
  return true;
}
