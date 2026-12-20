// Quy tắc của form "Túi giờ vàng" (BagFormModal) — hàm thuần, dùng chung cho form, reducer và kiểm thử.
// Ràng buộc khớp với supabase/merchant_bags_upgrade.sql để bản demo và backend thật hành xử giống nhau.
import { ALLERGEN_TAGS, BAG_CATEGORY_IDS } from '../data/mockData.js';
import { splitAmount } from '../store/walletLedger.js';
import { toMinutes } from './timeAndFormat.js';

export const BAG_LIMITS = Object.freeze({
  nameMin: 3, nameMax: 80, descMin: 10, descMax: 300, noteMax: 160,
  priceMin: 5000, priceMax: 2_000_000, qtyMin: 1, qtyMax: 200,
  suggestMin: 40, suggestMax: 60, // mức giảm gợi ý (%)
});

const TAG_IDS = new Set(ALLERGEN_TAGS.map((t) => t.id));
/** Thuần chay không đi cùng các tag có nguồn gốc động vật. */
const NOT_VEGAN = ['dairy', 'egg', 'seafood', 'pork'];

/** "45.000" / "45000đ" / "45 000" → 45000; rỗng → null. Bỏ mọi ký tự không phải số. */
export function parseMoney(text) {
  const digits = String(text ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  if (!digits) return null;
  return Math.min(Number(digits.slice(0, 10)), 9_999_999_999);
}

/** 45000 → "45.000" (dấu chấm phân tách hàng nghìn như cách viết tiền Việt Nam). */
export const formatMoney = (n) => (n == null ? '' : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'));

/**
 * Định dạng lại chuỗi người dùng vừa gõ và tính vị trí con trỏ mới (giữ con trỏ sau đúng chữ số đang gõ).
 * @returns {{ text: string, value: number|null, caret: number }}
 */
export function reformatMoneyInput(raw, caret = raw.length) {
  const digitsBefore = raw.slice(0, caret).replace(/\D/g, '').replace(/^0+(?=\d)/, '').length;
  const value = parseMoney(raw);
  const text = formatMoney(value);
  let pos = 0;
  let seen = 0;
  while (pos < text.length && seen < digitsBefore) {
    if (/\d/.test(text[pos])) seen += 1;
    pos += 1;
  }
  return { text, value, caret: pos };
}

/** % giảm làm tròn; null khi chưa đủ dữ liệu hợp lệ. */
export function discountOf(originalPrice, price) {
  if (!(originalPrice > 0) || !(price > 0) || price >= originalPrice) return null;
  return Math.round((1 - price / originalPrice) * 100);
}

/** Giá giờ vàng gợi ý cho một mức giảm, làm tròn xuống bội số 1.000đ. */
export const suggestedPrice = (originalPrice, percent) => Math.max(BAG_LIMITS.priceMin, Math.floor((originalPrice * (100 - percent)) / 100 / 1000) * 1000);

/** Bảng thực nhận mỗi túi — cùng công thức làm tròn với sổ cái ví (splitAmount), nên số hiển thị = số vào ví. */
export function payoutPreview(price, commissionRate) {
  if (!(price > 0)) return null;
  const { fee, net } = splitAmount(price, commissionRate);
  return { gross: price, fee, net, rate: commissionRate };
}

const isTime = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/** Ảnh hợp lệ: ảnh mẫu, ảnh nén lưu cục bộ (bản demo), hoặc ảnh trong bucket bag-images của Supabase. */
export function isValidBagImage(img) {
  if (img == null) return true;
  if (typeof img !== 'string') return false;
  if (/^sample:[a-z]+:[abc]$/.test(img)) return BAG_CATEGORY_IDS.includes(img.split(':')[1]);
  if (/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(img)) return img.length <= 400_000;
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/bag-images\/[A-Za-z0-9/_.-]+$/.test(img) && img.length <= 500;
}

/** Form trống cho "Tạo túi mới". */
export const emptyBagForm = (category = 'bakery') => ({
  name: '', category, description: '', allergenTags: [], allergens: '', image: null,
  originalPrice: null, price: null, dailyQty: 5, saleOpen: '', pickupFrom: '19:00', pickupTo: '21:00', isRecurring: true,
});

/** Túi đang có → giá trị form (chỉnh sửa / nhân bản). */
export const bagToForm = (b) => ({
  name: b.name, category: b.category, description: b.description ?? '', allergenTags: [...(b.allergenTags ?? [])],
  allergens: b.allergens ?? '', image: b.image ?? null, originalPrice: b.originalPrice, price: b.price,
  dailyQty: b.dailyQty ?? Math.max(1, b.qty), saleOpen: b.saleOpen ?? '', pickupFrom: b.pickupFrom, pickupTo: b.pickupTo,
  isRecurring: b.isRecurring !== false,
});

/**
 * Kiểm tra form. Trả về { errors, warnings }: errors chặn lưu (báo đỏ dưới từng ô), warnings chỉ gợi ý.
 * Thông báo tiếng Việt, ngắn, nói rõ cách sửa.
 */
export function validateBagForm(f) {
  const L = BAG_LIMITS;
  const errors = {};
  const warnings = {};
  const name = String(f.name ?? '').trim();
  if (name.length < L.nameMin) errors.name = 'Nhập tên túi (ít nhất 3 ký tự), ví dụ “Túi bánh mì & croissant cuối ngày”.';
  else if (name.length > L.nameMax) errors.name = `Tên túi tối đa ${L.nameMax} ký tự.`;
  if (!BAG_CATEGORY_IDS.includes(f.category)) errors.category = 'Chọn danh mục cho túi.';
  const desc = String(f.description ?? '').trim();
  if (desc.length < L.descMin) errors.description = 'Mô tả ngắn các nhóm món dự kiến có trong túi (ít nhất 10 ký tự).';
  else if (desc.length > L.descMax) errors.description = `Mô tả tối đa ${L.descMax} ký tự.`;
  const tags = Array.isArray(f.allergenTags) ? f.allergenTags : [];
  if (tags.some((t) => !TAG_IDS.has(t))) errors.allergenTags = 'Tag dị ứng không hợp lệ.';
  else if (tags.includes('vegan') && tags.some((t) => NOT_VEGAN.includes(t))) {
    errors.allergenTags = 'Túi “Thuần chay” không thể chứa sữa, trứng, hải sản hay thịt heo — bỏ bớt một tag.';
  }
  if (String(f.allergens ?? '').length > L.noteMax) errors.allergens = `Ghi chú dị ứng tối đa ${L.noteMax} ký tự.`;
  if (!isValidBagImage(f.image)) errors.image = 'Ảnh không hợp lệ, vui lòng chọn lại.';

  const op = f.originalPrice;
  const p = f.price;
  if (!Number.isInteger(op) || op <= 0) errors.originalPrice = 'Nhập giá gốc tham khảo của các món trong túi.';
  else if (op > L.priceMax * 5) errors.originalPrice = 'Giá gốc quá lớn, kiểm tra lại số 0.';
  if (!Number.isInteger(p) || p <= 0) errors.price = 'Nhập giá giờ vàng khách sẽ trả.';
  else if (p < L.priceMin) errors.price = `Giá giờ vàng tối thiểu ${formatMoney(L.priceMin)}đ.`;
  else if (p > L.priceMax) errors.price = `Giá giờ vàng tối đa ${formatMoney(L.priceMax)}đ.`;
  else if (Number.isInteger(op) && op > 0 && p >= op) errors.price = 'Giá giờ vàng phải thấp hơn giá gốc.';
  const d = discountOf(op, p);
  if (d != null && !errors.price && (d < L.suggestMin || d > L.suggestMax)) {
    warnings.price = d < L.suggestMin
      ? `Mới giảm ${d}% — túi giảm ${L.suggestMin}–${L.suggestMax}% thường bán hết nhanh hơn.`
      : `Giảm tới ${d}% — kiểm tra lại để không bán lỗ; mức thường dùng là ${L.suggestMin}–${L.suggestMax}%.`;
  }

  if (!Number.isInteger(f.dailyQty) || f.dailyQty < L.qtyMin) errors.dailyQty = 'Mở bán ít nhất 1 túi mỗi ngày.';
  else if (f.dailyQty > L.qtyMax) errors.dailyQty = `Tối đa ${L.qtyMax} túi mỗi ngày.`;

  if (!isTime(f.pickupFrom)) errors.pickupFrom = 'Chọn giờ bắt đầu nhận túi.';
  if (!isTime(f.pickupTo)) errors.pickupTo = 'Chọn giờ kết thúc nhận túi.';
  else if (isTime(f.pickupFrom) && toMinutes(f.pickupTo) <= toMinutes(f.pickupFrom)) errors.pickupTo = 'Giờ kết thúc phải sau giờ bắt đầu nhận.';
  else if (isTime(f.pickupFrom) && toMinutes(f.pickupTo) - toMinutes(f.pickupFrom) < 30) warnings.pickupTo = 'Khung nhận dưới 30 phút dễ khiến khách đến không kịp.';
  if (f.saleOpen) {
    if (!isTime(f.saleOpen)) errors.saleOpen = 'Giờ mở bán không hợp lệ.';
    else if (isTime(f.pickupFrom) && toMinutes(f.saleOpen) > toMinutes(f.pickupFrom)) errors.saleOpen = 'Giờ mở bán phải trước (hoặc đúng) giờ bắt đầu nhận túi.';
  }
  return { errors, warnings };
}

/** Form hợp lệ → các trường lưu vào túi (đã cắt khoảng trắng, bỏ tag trùng). null nếu không hợp lệ. */
export function formToBagFields(f) {
  if (Object.keys(validateBagForm(f).errors).length) return null;
  return {
    name: f.name.trim(), category: f.category, description: f.description.trim(),
    allergenTags: [...new Set(f.allergenTags)], allergens: String(f.allergens ?? '').trim(), image: f.image ?? null,
    originalPrice: f.originalPrice, price: f.price, dailyQty: f.dailyQty,
    saleOpen: f.saleOpen || null, pickupFrom: f.pickupFrom, pickupTo: f.pickupTo, isRecurring: !!f.isRecurring,
  };
}
