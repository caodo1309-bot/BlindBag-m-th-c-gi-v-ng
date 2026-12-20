import { CATEGORY_LABEL, DEFAULT_LOCATION, STORES } from '../data/mockData.js';
import { calcImpact, discountPercent, haversineKm, matchesWindow, normalizeVi } from '../utils/timeAndFormat.js';
import { bagRating, storeRating } from '../utils/rating.js';
import { bagStatus, STATUS_RANK } from '../utils/bagStatus.js';

export const findBag = (state, id) => state.bags.find((b) => b.id === id);

/**
 * Thông tin cửa hàng hiện hành: dữ liệu gốc + phần chủ quán đã sửa trong MyStore (địa chỉ, tọa độ, tỉnh/thành).
 * Luôn đọc cửa hàng qua hàm này ở những chỗ dùng địa chỉ / tọa độ.
 */
export const selectStore = (state, storeId) => {
  const base = STORES[storeId];
  const edit = state.storeEdits?.[storeId];
  return edit ? { ...base, ...edit } : base;
};

/** Tất cả cửa hàng (đã áp dụng chỉnh sửa), dạng [id, store]. */
export const selectAllStores = (state) => Object.keys(STORES).map((id) => [id, selectStore(state, id)]);

/** Số cửa hàng theo mã tỉnh/thành — để bộ chọn khu vực ghi "3 quán" / "Sắp có". */
export function selectStoreCountByProvince(state) {
  const out = {};
  for (const [, st] of selectAllStores(state)) out[st.provinceCode] = (out[st.provinceCode] || 0) + 1;
  return out;
}

/**
 * Túi khớp bộ lọc, kèm `distanceKm` (đường chim bay) tính từ `origin` = vị trí người dùng
 * (hoặc trung tâm tỉnh/thành đang chọn nếu chưa có GPS). Sắp xếp: còn túi → sắp mở → hết túi…, rồi gần trước.
 * `area` (từ resolveArea, không bắt buộc): 'near' → chỉ quán trong bán kính; 'province' → đúng tỉnh (+ khu vực).
 * Đây là bản chạy trên trình duyệt của RPC get_nearby_bags (supabase/schema_nationwide.sql).
 */
export function selectFilteredBags(state, origin = DEFAULT_LOCATION, area = null) {
  const { district, category, status, query, window: pickupWindow = 'all' } = state.ui;
  const q = normalizeVi(query.trim());
  return state.bags
    .map((bag) => {
      const store = selectStore(state, bag.storeId);
      return { bag, store, status: bagStatus(bag, state), distanceKm: haversineKm(origin, store) };
    })
    .filter(({ bag, store, status: st, distanceKm }) => {
      if (st === 'hidden') return false; // quán tạm tắt mở bán: khách không thấy
      if (area?.kind === 'near' && distanceKm > area.radiusKm) return false;
      if (area?.kind === 'province' && (store.provinceCode !== area.provinceCode || (area.area && store.district !== area.area))) return false;
      if (!area && district !== 'all' && store.district !== district) return false;
      if (category !== 'all' && bag.category !== category) return false;
      if (status !== 'all' && st !== status) return false;
      if (!matchesWindow(bag, pickupWindow)) return false;
      if (q && !normalizeVi(`${store.name} ${bag.name} ${CATEGORY_LABEL[bag.category]} ${bag.description}`).includes(q)) return false;
      return true;
    })
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.distanceKm - b.distanceKm);
}

export const hasActiveFilters = ({ ui }) =>
  ui.district !== 'all' || ui.category !== 'all' || ui.status !== 'all' || (ui.window ?? 'all') !== 'all' || ui.query.trim() !== '';

export const CLEARED_FILTERS = { district: 'all', query: '', category: 'all', status: 'all', window: 'all' };

export const selectStoreRating = (state, storeId) => storeRating(state.reviews, storeId);
export const selectBagRating = (state, bagId) => bagRating(state.reviews, bagId);

/** Đánh giá của một quán, mới cập nhật trước. */
export const selectStoreReviews = (state, storeId) =>
  Object.values(state.reviews).filter((r) => r.storeId === storeId).reverse();

export function selectStoreSummary(state, storeId) {
  const bags = state.bags.filter((b) => b.storeId === storeId);
  const sold = bags.reduce((sum, b) => sum + b.soldToday, 0);
  const gmv = bags.reduce((sum, b) => sum + b.soldToday * b.price, 0);
  const commission = Math.round((gmv * state.commissionRate) / 100);
  return { bags, sold, gmv, commission, net: gmv - commission };
}

export function selectImpact(state) {
  const done = state.orders.filter((o) => o.status === 'done');
  return { done, ...calcImpact(done) };
}

export const selectPendingForBag = (state, bagId) => state.orders.filter((o) => o.bagId === bagId && o.status === 'pending');

/** Số túi khách đã thanh toán giữ chỗ (đơn Đang chờ nhận) của một suất. */
export const selectReservedQty = (state, bagId) => selectPendingForBag(state, bagId).reduce((s, o) => s + o.qty, 0);

/**
 * Khi quán thiếu `bagsShort` túi so với số đã giữ chỗ: chọn đơn mới nhất trước để hủy
 * (khách đặt sớm được ưu tiên giữ suất), tới khi đủ số túi cần cắt.
 */
export function selectOrdersToCover(state, bagId, bagsShort) {
  const picked = [];
  let covered = 0;
  for (const o of selectPendingForBag(state, bagId)) { // orders đã xếp mới nhất trước
    if (covered >= bagsShort) break;
    picked.push(o);
    covered += o.qty;
  }
  return picked;
}

/** Thống kê hoàn tiền hôm nay của một quán. */
export function selectStoreRefunds(state, storeId) {
  const refunded = state.orders.filter((o) => o.storeId === storeId && o.status === 'refunded' && o.refund?.today);
  return { count: refunded.length, bags: refunded.reduce((s, o) => s + o.qty, 0), amount: refunded.reduce((s, o) => s + o.refund.amount, 0) };
}

/** Mọi suất túi kèm cửa hàng + trạng thái, xếp: đang bán trước, rồi giảm giá sâu trước (dùng cho landing). */
export function selectLiveBags(state) {
  return state.bags
    .map((bag) => ({ bag, store: STORES[bag.storeId], status: bagStatus(bag, state) }))
    .filter((x) => x.status !== 'hidden')
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || discountPercent(b.bag) - discountPercent(a.bag));
}
