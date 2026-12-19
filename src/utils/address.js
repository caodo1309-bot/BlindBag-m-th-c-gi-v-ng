// Định dạng / tách địa chỉ cửa hàng theo cấu trúc hành chính Việt Nam.
import { PROVINCE_BY_CODE } from '../data/vietnamLocations.js';

/** Khung bao lãnh thổ Việt Nam (gồm Hoàng Sa, Trường Sa) — chặn tọa độ nhập nhầm thứ tự / ngoài nước. */
export const isVnCoord = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && lat >= 8 && lat <= 23.5 && lng >= 102 && lng <= 117.5;

const WARD_RE = /^(Phường|Xã|Thị trấn|Đặc khu)\s/i;

/** Địa chỉ đầy đủ: "<số nhà, đường>, <phường/xã>, <khu vực>, <tỉnh/thành>" (không lặp tỉnh nếu đã có). */
export function formatStoreAddress(store) {
  const p = PROVINCE_BY_CODE[store.provinceCode];
  if (!p) return store.address;
  const tail = [p.name, p.short, p.short.replace(/^TP\.\s*/, '')];
  return tail.some((t) => store.address.includes(t)) ? store.address : `${store.address}, ${p.short}`;
}

/**
 * Tách địa chỉ dạng "48 Trần Quốc Thảo, Phường Võ Thị Sáu, Quận 3" thành các ô của form
 * (số nhà/đường, phường/xã) để chủ quán chỉnh sửa. Cửa hàng đã lưu bằng form mới có sẵn street/ward.
 */
export function splitStoreAddress(store) {
  if (store.street != null || store.ward != null) return { street: store.street ?? '', ward: store.ward ?? '' };
  const parts = store.address.split(',').map((x) => x.trim()).filter(Boolean);
  const wi = parts.findIndex((x) => WARD_RE.test(x));
  if (wi === -1) return { street: parts.filter((x) => x !== store.district).join(', '), ward: '' };
  return { street: parts.slice(0, wi).join(', '), ward: parts[wi] };
}

/** Ghép địa chỉ hiển thị từ các ô của form. */
export const joinAddress = ({ street, ward, district }) => [street, ward, district].map((x) => (x ?? '').trim()).filter(Boolean).join(', ');

/**
 * Đọc tọa độ từ chuỗi người dùng dán: "10.78207, 106.68703" hoặc link Google Maps
 * (…/@10.78,106.68,17z · ?q=10.78,106.68 · ?query=… · !3d10.78!4d106.68). Không gọi API nào.
 * @returns {{lat:number,lng:number}|null}
 */
export function parseLatLng(text) {
  const t = String(text ?? '').trim();
  if (!t) return null;
  const pats = [
    /!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /@(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/,
    /[?&](?:q|query|ll|destination)=(-?\d{1,3}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i,
    /^(-?\d{1,3}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)$/,
  ];
  for (const re of pats) {
    const m = t.match(re);
    if (m) return { lat: Number(m[1]), lng: Number(m[2]) };
  }
  return null;
}
