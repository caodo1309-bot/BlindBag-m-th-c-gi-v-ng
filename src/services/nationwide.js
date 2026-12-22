// Gửi "đăng ký nhận thông báo khi có quán" (area_waitlist) và "đăng ký mở gian hàng đối tác"
// (merchant_applications) lên Supabase qua RPC công khai (anon key, có RLS + kiểm tra trong hàm SQL).
// Chưa cấu hình VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY (bản demo) → lưu trên máy để thử giao diện.
const url = () => String(import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const anonKey = () => String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
export const hasBackend = () => !!(url() && anonKey());

async function rpc(name, body, accessToken) {
  const res = await fetch(`${url()}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: anonKey(), Authorization: `Bearer ${accessToken || anonKey()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, code: String(data?.message ?? `HTTP_${res.status}`) };
  return { ok: true, data };
}

function saveLocal(key, item) {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    list.unshift({ ...item, at: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(list.slice(0, 20)));
  } catch { /* bộ nhớ bị chặn */ }
}

/**
 * Khách đăng ký nhận thông báo khi khu vực có quán.
 * @param {{ provinceCode, district?, lat?, lng?, contact }} p contact = SĐT hoặc email
 */
export async function joinAreaWaitlist(p, accessToken) {
  if (!hasBackend()) {
    saveLocal('blindbag_area_waitlist', p);
    return { ok: true, demo: true };
  }
  try {
    return await rpc('join_area_waitlist', {
      p_province_code: p.provinceCode, p_district_name: p.district || null,
      p_lat: p.lat ?? null, p_lng: p.lng ?? null, p_contact: p.contact,
    }, accessToken);
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
}

/** Đăng ký mở gian hàng đối tác (form toàn quốc). */
export async function submitMerchantApplication(a, accessToken) {
  if (!hasBackend()) {
    saveLocal('blindbag_merchant_applications', a);
    return { ok: true, demo: true };
  }
  try {
    return await rpc('submit_merchant_application', {
      p_store_name: a.storeName, p_category: a.category, p_contact_name: a.contactName, p_phone: a.phone,
      p_province_code: a.provinceCode, p_district_name: a.district || null, p_ward_name: a.ward,
      p_address_detail: a.street, p_lat: a.lat ?? null, p_lng: a.lng ?? null,
    }, accessToken);
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
}

/** Kiểm tra liên hệ: số di động Việt Nam (0xxxxxxxxx / +84) hoặc email. Trả về chuỗi đã chuẩn hóa hoặc null. */
export function normalizeContact(raw) {
  const t = String(raw ?? '').trim();
  const digits = t.replace(/[\s.-]/g, '');
  if (/^(\+?84|0)(3|5|7|8|9)\d{8}$/.test(digits)) return digits.replace(/^\+?84/, '0');
  if (/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(t)) return t.toLowerCase();
  return null;
}

/**
 * Mức độ phủ sóng hôm nay của một tỉnh/thành (Trang chủ): số túi đang mở bán và số cửa hàng.
 * Dùng RPC công khai get_nearby_bags (chỉ trả túi đang mở bán, đã ẩn túi tạm ngừng / chưa tới giờ mở bán).
 * @returns {Promise<{ ok: true, bags: number, stores: number, more: boolean } | { ok: false, code: string }>}
 */
export async function getProvinceCoverage(provinceCode) {
  if (!hasBackend()) return { ok: false, code: 'NO_BACKEND' };
  const LIMIT = 100;
  try {
    const r = await rpc('get_nearby_bags', { filter_province_code: provinceCode, p_limit: LIMIT });
    if (!r.ok || !Array.isArray(r.data)) return { ok: false, code: r.code ?? 'BAD_RESPONSE' };
    const stores = new Set(r.data.map((x) => x.store_id));
    const bags = r.data.reduce((s, x) => s + Math.max(0, Number(x.quantity) || 0), 0);
    return { ok: true, bags, stores: stores.size, more: r.data.length >= LIMIT };
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
}
