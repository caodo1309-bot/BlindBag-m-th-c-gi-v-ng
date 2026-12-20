// Lưu / khôi phục state BlindBag trong localStorage.
// Mọi thao tác đều bọc try/catch: storage trống, JSON hỏng, sai cấu trúc hay bị trình duyệt chặn
// đều quay về dữ liệu mẫu, app không bao giờ crash vì storage.

import { ALLERGEN_TAGS, BAG_CATEGORY_IDS, PICKUP_WINDOWS, REVIEW_CRITERIA, REVIEW_TAGS, STORES, createSeedState, withBagDefaults } from '../data/mockData.js';
import { BAG_LIMITS, isValidBagImage } from '../utils/bagForm.js';
import { PROVINCE_BY_CODE } from '../data/vietnamLocations.js';
import { isVnCoord } from '../utils/address.js';
import { normalizeRange, normalizeTime, resumeTime, simTime } from '../utils/timeAndFormat.js';
import { isScore } from '../utils/rating.js';
import { buildWalletForOrders } from './walletLedger.js';

export const STORAGE_KEY = 'blindbag_goldhour_v1';
export const SCHEMA_VERSION = 1;
const BACKUP_KEY = `${STORAGE_KEY}__hong`; // giữ lại bản lỗi để có thể kiểm tra

/** Các phần state được lưu. Mọi thứ khác (dialog, toast, sheet đang mở) là state tạm của component. */
const PERSISTED_KEYS = [
  'bags', 'orders', 'reviews', 'schedules', 'commissionRate', // dữ liệu nghiệp vụ
  'clock', 'time', 'orderSeq', 'noticeSeq', 'unseenOrders', // đồng hồ & bộ đếm
  'notices', 'notifiedKeys', 'orderStatusLog', // trung tâm thông báo + chống trùng
  'bagSeq', 'businessDate', // mã túi mới do quán tạo + ngày kinh doanh (đặt lại túi lặp lại mỗi ngày)
  'storeEdits', // địa chỉ / tỉnh-thành / tọa độ chủ quán đã cập nhật trong MyStore
  'wallet', // Ví BlindBag: số dư, sổ cái bất biến, tài khoản ngân hàng & lệnh rút của quán
  'ui', // chế độ, tab, bộ lọc đang chọn
];

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const isTime = (t) => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t);

/**
 * Nâng cấp dữ liệu lưu từ bản cũ trước khi kiểm tra, để không phải bỏ dữ liệu của người dùng:
 * - giờ nhận túi viết lệch chuẩn ("7:30", "19h30") → "HH:mm"; giờ hỏng → khung giờ gốc của suất
 * - chưa có `reviews` → {}; đánh giá lỗi hoặc gắn với đơn chưa hoàn tất → bỏ riêng đánh giá đó
 * - chưa có bộ lọc khung giờ → "Tất cả khung giờ"
 */
export function migrateData(d) {
  if (!isObj(d)) return d;
  const seedBags = Object.fromEntries(createSeedState().bags.map((b) => [b.id, b]));
  const out = { ...d };
  if (Array.isArray(d.bags)) {
    out.bags = d.bags.map((b) => {
      if (!isObj(b)) return b;
      const seed = seedBags[b.id];
      const range = normalizeRange(b.pickupFrom, b.pickupTo, seed ? { from: seed.pickupFrom, to: seed.pickupTo } : undefined);
      return sanitizeBag({ ...withBagDefaults(b), pickupFrom: range.from, pickupTo: range.to, openAt: b.openAt == null ? null : normalizeTime(b.openAt) });
    });
  }
  if (Array.isArray(d.orders)) {
    const bagById = Object.fromEntries((out.bags ?? []).filter(isObj).map((b) => [b.id, b]));
    out.orders = d.orders.map((o) => {
      if (!isObj(o)) return o;
      const bag = bagById[o.bagId];
      const range = normalizeRange(o.pickupFrom, o.pickupTo, bag ? { from: bag.pickupFrom, to: bag.pickupTo } : undefined);
      return { ...o, pickupFrom: range.from, pickupTo: range.to };
    });
  }
  // Bản trước khi mở rộng toàn quốc: thêm suất túi + lịch bán của cửa hàng mới (giữ nguyên dữ liệu cũ).
  if (Array.isArray(out.bags) && isObj(d.schedules)) {
    const seed = createSeedState();
    const haveStores = new Set(Object.keys(d.schedules));
    const newStores = Object.keys(STORES).filter((id) => !haveStores.has(id));
    if (newStores.length) {
      out.schedules = { ...d.schedules, ...Object.fromEntries(newStores.map((id) => [id, seed.schedules[id]])) };
      const haveBags = new Set(out.bags.filter(isObj).map((b) => b.id));
      out.bags = [...seed.bags.filter((b) => newStores.includes(b.storeId) && !haveBags.has(b.id)), ...out.bags];
    }
  }
  out.storeEdits = sanitizeStoreEdits(d.storeEdits);
  out.bagSeq = Number.isInteger(d.bagSeq) && d.bagSeq >= 100 ? d.bagSeq : 100;
  out.businessDate = typeof d.businessDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.businessDate) ? d.businessDate : null;
  out.reviews = sanitizeReviews(d.reviews, out.orders);
  // Đồng hồ: bản cũ chỉ có `clock` (phút) → tạo đồng hồ mô phỏng bắt đầu từ phút đó.
  const t = d.time;
  if (!(isObj(t) && (t.mode === 'real' || (t.mode === 'sim' && Number.isFinite(t.baseSec) && Number.isFinite(t.baseMs))))) {
    out.time = simTime((Number.isFinite(d.clock) ? d.clock : 18 * 60 + 45) * 60);
  }
  // Thông báo bản cũ chỉ có `text` → bổ sung tiêu đề / thời điểm; bỏ mục hỏng.
  out.notices = (Array.isArray(d.notices) ? d.notices : [])
    .filter((n) => isObj(n) && Number.isFinite(n.id) && typeof n.text === 'string')
    .map((n) => ({ kind: 'info', title: 'Cập nhật đơn hàng', action: '', at: '', key: `legacy:${n.id}`, ...n, read: !!n.read }));
  out.notifiedKeys = Array.isArray(d.notifiedKeys) ? d.notifiedKeys.filter((k) => typeof k === 'string') : [];
  // Chưa có nhật ký trạng thái → coi trạng thái hiện tại là đã ghi nhận, tránh "dội" thông báo cũ khi nâng cấp.
  if (!isObj(d.orderStatusLog) && Array.isArray(out.orders)) {
    out.orderStatusLog = Object.fromEntries(out.orders.filter(isObj).map((o) => [o.id, o.status]));
  }
  // Dữ liệu từ trước khi có Ví BlindBag: dựng ví từ đơn hiện có (đơn chờ → ký quỹ, đơn xong → đã đối soát).
  if (!isObj(d.wallet) && Array.isArray(out.orders) && out.orders.every((o) => isObj(o) && Number.isInteger(o.unitPrice) && Number.isInteger(o.qty))) {
    out.orders = out.orders.map((o) => ({ ...o }));
    try {
      buildWalletForOrders(out);
    } catch {
      delete out.wallet; // để isValidData từ chối và quay về dữ liệu mẫu
    }
  }
  if (isObj(out.ui) && !PICKUP_WINDOWS.some((w) => w.id === out.ui.window)) out.ui = { ...out.ui, window: 'all' };
  if (isObj(out.ui) && !['today', 'products', 'orders', 'settings'].includes(out.ui.merchantTab)) out.ui = { ...out.ui, merchantTab: 'today' };
  // Góc nhìn (landing | app): dữ liệu bản cũ chưa có → để seed quyết định (landing); giá trị lạ → landing.
  if (isObj(out.ui)) {
    const { openBagId: _transient, ...ui } = out.ui; // mở chi tiết túi chỉ là lệnh một lần, không khôi phục sau F5
    out.ui = ui;
    if ('view' in ui && ui.view !== 'landing' && ui.view !== 'app') out.ui.view = 'landing';
  }
  return out;
}

const TAG_IDS = new Set(ALLERGEN_TAGS.map((t) => t.id));
const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

/** Trường của form "Túi giờ vàng": giá trị lạ (sửa tay localStorage, bản cũ) → về mặc định an toàn. */
function sanitizeBag(b) {
  if (!isObj(b)) return b;
  const out = { ...b };
  if (!BAG_CATEGORY_IDS.includes(out.category)) out.category = 'mixed';
  if (!isValidBagImage(out.image)) out.image = null;
  out.allergenTags = Array.isArray(out.allergenTags) ? [...new Set(out.allergenTags.filter((t) => TAG_IDS.has(t)))] : [];
  out.isActive = out.isActive !== false;
  out.isRecurring = out.isRecurring !== false;
  if (!Number.isInteger(out.dailyQty) || out.dailyQty < 1 || out.dailyQty > BAG_LIMITS.qtyMax) out.dailyQty = Math.min(BAG_LIMITS.qtyMax, Math.max(1, Number.isInteger(out.qty) ? out.qty : 1));
  out.saleOpen = isTime(out.saleOpen) ? out.saleOpen : null;
  out.description = clip(out.description, BAG_LIMITS.descMax);
  out.allergens = clip(out.allergens, BAG_LIMITS.noteMax);
  return out;
}

/** Số di động Việt Nam 10 số → dạng dễ đọc "0901 234 567"; không hợp lệ → null. */
export function normalizeStorePhone(raw) {
  const d = String(raw ?? '').replace(/[\s.-]/g, '').replace(/^\+?84/, '0');
  if (!/^0[35789]\d{8}$/.test(d)) return null;
  return `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7)}`;
}

/**
 * Chỉnh sửa thông tin cửa hàng trong MyStore: chỉ giữ cửa hàng có thật.
 * - Địa chỉ (cả nhóm): tỉnh/thành hợp lệ, tọa độ trong lãnh thổ Việt Nam, có địa chỉ.
 * - Số điện thoại liên hệ (tùy chọn): số di động Việt Nam.
 */
export function sanitizeStoreEdits(edits) {
  if (!isObj(edits)) return {};
  const out = {};
  for (const [id, e] of Object.entries(edits)) {
    if (!STORES[id] || !isObj(e)) continue;
    const clean = {};
    if (PROVINCE_BY_CODE[e.provinceCode] && isVnCoord(e.lat, e.lng) && typeof e.address === 'string' && e.address.trim()) {
      Object.assign(clean, {
        provinceCode: e.provinceCode,
        district: clip(e.district, 60),
        ward: clip(e.ward, 80),
        street: clip(e.street, 160),
        address: e.address.slice(0, 260),
        lat: e.lat,
        lng: e.lng,
      });
    }
    const phone = normalizeStorePhone(e.phone);
    if (phone) clean.phone = phone;
    if (Object.keys(clean).length) out[id] = clean;
  }
  return out;
}

function sanitizeReviews(reviews, orders) {
  if (!isObj(reviews) || !Array.isArray(orders)) return {};
  const done = Object.fromEntries(orders.filter((o) => isObj(o) && o.status === 'done').map((o) => [o.id, o]));
  const clean = {};
  for (const [id, r] of Object.entries(reviews)) {
    const order = done[id];
    if (!order || !isObj(r) || !isObj(r.scores) || !REVIEW_CRITERIA.every((c) => isScore(r.scores[c.id]))) continue;
    clean[id] = {
      orderId: id, storeId: order.storeId, bagId: order.bagId,
      scores: Object.fromEntries(REVIEW_CRITERIA.map((c) => [c.id, r.scores[c.id]])),
      tags: Array.isArray(r.tags) ? r.tags.filter((t) => REVIEW_TAGS.includes(t)) : [],
      note: typeof r.note === 'string' ? r.note.slice(0, 200) : '',
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : '',
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : '',
    };
  }
  return clean;
}

/** Kiểm tra cấu trúc đủ chặt để các component render không lỗi. */
export function isValidData(d) {
  if (!isObj(d)) return false;
  if (!Array.isArray(d.bags) || !Array.isArray(d.orders) || !isObj(d.schedules) || !isObj(d.ui) || !isObj(d.reviews)) return false;
  if (![0, 15, 25].includes(d.commissionRate)) return false;
  if (!Number.isFinite(d.clock) || !Number.isFinite(d.orderSeq) || !Array.isArray(d.notices)) return false;
  if (!isValidWallet(d.wallet)) return false;
  const bagIds = new Set();
  for (const b of d.bags) {
    if (!isObj(b) || typeof b.id !== 'string' || !Number.isInteger(b.qty) || b.qty < 0) return false;
    if (!isTime(b.pickupFrom) || !isTime(b.pickupTo) || !(b.openAt === null || isTime(b.openAt))) return false;
    if (!Array.isArray(d.schedules[b.storeId]?.days) || d.schedules[b.storeId].days.length !== 7) return false;
    bagIds.add(b.id);
  }
  for (const o of d.orders) {
    if (!isObj(o) || !bagIds.has(o.bagId) || !['pending', 'done', 'refunded'].includes(o.status)) return false;
    if (!Number.isInteger(o.qty) || !isTime(o.pickupFrom) || !isTime(o.pickupTo)) return false;
  }
  return true;
}

function isValidWallet(w) {
  if (!isObj(w) || !isObj(w.accounts) || !isObj(w.banks) || !Array.isArray(w.txns) || !Array.isArray(w.payouts)) return false;
  if (typeof w.walletCode !== 'string' || !Number.isInteger(w.txSeq) || !Number.isInteger(w.payoutSeq)) return false;
  for (const a of Object.values(w.accounts)) {
    if (!isObj(a) || !Number.isInteger(a.available) || !Number.isInteger(a.pending) || a.available < 0 || a.pending < 0) return false;
  }
  return w.txns.every((t) => isObj(t) && typeof t.key === 'string' && Number.isInteger(t.dAvail) && Number.isInteger(t.dPending))
    && w.payouts.every((p) => isObj(p) && typeof p.id === 'string' && Number.isInteger(p.amount) && isObj(p.bank));
}

/**
 * Đọc state đã lưu.
 * @returns {{ state, issue: null|'empty'|'corrupt'|'blocked', savedAt: string|null }}
 */
export function loadPersistedState() {
  const seed = createSeedState();
  let raw;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return { state: seed, issue: 'blocked', savedAt: null };
  }
  if (raw == null) return { state: seed, issue: 'empty', savedAt: null };

  try {
    const envelope = JSON.parse(raw);
    const data = envelope?.schemaVersion === SCHEMA_VERSION ? migrateData(envelope.data) : null;
    if (!isValidData(data)) throw new Error('Sai cấu trúc');
    // Trộn với seed để khóa mới (nếu sau này thêm) luôn có giá trị mặc định.
    const state = { ...seed, ...data, ui: { ...seed.ui, ...data.ui } };
    state.time = resumeTime(state.time); // F5: đồng hồ mô phỏng chạy tiếp, không lùi
    return { state, issue: null, savedAt: envelope.savedAt ?? null };
  } catch {
    try {
      window.localStorage.setItem(BACKUP_KEY, raw);
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* không ghi được cũng không sao */
    }
    return { state: seed, issue: 'corrupt', savedAt: null };
  }
}

/** Ghi state. Trả về thời điểm lưu (chuỗi ISO) hoặc null nếu storage bị chặn / đầy. */
export function savePersistedState(state) {
  const data = Object.fromEntries(PERSISTED_KEYS.map((k) => [k, state[k]]));
  const savedAt = new Date().toISOString();
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, savedAt, data }));
    return savedAt;
  } catch {
    return null;
  }
}

/** Xóa dữ liệu đã lưu (dùng khi Đặt lại dữ liệu mẫu). */
export function clearPersistedState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(BACKUP_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Đọc một giá trị raw nhận được từ sự kiện `storage` (tab khác vừa ghi). */
export function parseExternalValue(raw) {
  try {
    const envelope = JSON.parse(raw);
    if (envelope?.schemaVersion !== SCHEMA_VERSION) return null;
    const data = migrateData(envelope.data);
    return isValidData(data) ? { ...envelope, data } : null;
  } catch {
    return null;
  }
}
