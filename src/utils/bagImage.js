// Ảnh túi do quán tải lên: nén phía trình duyệt rồi đưa lên Supabase Storage (bucket "bag-images"),
// hoặc lưu cục bộ dạng data URL ở bản demo. Không gửi ảnh gốc nặng vài MB qua mạng 4G của quán.
import { isValidBagImage } from './bagForm.js';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
export const IMAGE_ACCEPT = ACCEPT.join(',');
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch { /* trình duyệt cũ không hỗ trợ tùy chọn → thử <img> */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Nén ảnh: thu nhỏ cạnh dài về `maxSide`, xuất WebP (Safari cũ không có → JPEG). Thử giảm chất lượng tới khi ≤ maxBytes.
 * @returns {Promise<{ blob: Blob, type: string, width: number, height: number }>}
 */
export async function compressImage(file, { maxSide = 1280, maxBytes = 350_000 } = {}) {
  if (!file || !ACCEPT.includes(file.type)) throw new Error('UNSUPPORTED_TYPE');
  if (file.size > MAX_INPUT_BYTES) throw new Error('TOO_LARGE');
  const src = await decode(file);
  const scale = Math.min(1, maxSide / Math.max(src.width, src.height));
  const width = Math.max(1, Math.round(src.width * scale));
  const height = Math.max(1, Math.round(src.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // ảnh PNG trong suốt → nền trắng khi chuyển JPEG
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(src, 0, 0, width, height);
  src.close?.();
  const toBlob = (type, q) => new Promise((resolve) => canvas.toBlob(resolve, type, q));
  let type = 'image/webp';
  let blob = await toBlob(type, 0.8);
  if (!blob || blob.type !== 'image/webp') { type = 'image/jpeg'; blob = await toBlob(type, 0.8); }
  for (const q of [0.68, 0.55, 0.42]) {
    if (blob && blob.size <= maxBytes) break;
    blob = await toBlob(type, q);
  }
  if (!blob) throw new Error('ENCODE_FAILED');
  return { blob, type, width, height };
}

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error('READ_FAILED'));
  r.readAsDataURL(blob);
});

const supabaseUrl = () => String(import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const anonKey = () => String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/**
 * Nén + tải ảnh lên. Có Supabase và chủ quán đã đăng nhập (accessToken) → bucket bag-images/<store_id>/<uuid>.webp
 * (RLS chỉ cho chủ quán ghi vào thư mục cửa hàng của mình) và trả về URL công khai.
 * Bản demo → ảnh nhỏ hơn (lưu trong localStorage) dạng data URL.
 * @returns {Promise<{ ok: true, url: string, bytes: number, demo?: boolean } | { ok: false, message: string }>}
 */
export async function uploadBagImage(file, { storeId, accessToken } = {}) {
  const remote = !!(supabaseUrl() && anonKey() && accessToken && /^[0-9a-f-]{36}$/i.test(storeId ?? ''));
  let out;
  try {
    out = await compressImage(file, remote ? { maxSide: 1280, maxBytes: 350_000 } : { maxSide: 720, maxBytes: 120_000 });
  } catch (e) {
    const msg = {
      UNSUPPORTED_TYPE: 'Chỉ nhận ảnh JPG, PNG hoặc WebP. Ảnh HEIC của iPhone: chọn “Chụp ảnh” hoặc đổi sang JPG.',
      TOO_LARGE: 'Ảnh lớn hơn 15 MB — chọn ảnh khác hoặc chụp lại.',
    }[e.message];
    return { ok: false, message: msg ?? 'Không đọc được ảnh này, vui lòng chọn ảnh khác.' };
  }
  if (!remote) {
    const url = await blobToDataUrl(out.blob);
    return isValidBagImage(url) ? { ok: true, url, bytes: out.blob.size, demo: true } : { ok: false, message: 'Ảnh vẫn quá nặng sau khi nén, vui lòng chọn ảnh khác.' };
  }
  const ext = out.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `${storeId}/${crypto.randomUUID()}.${ext}`;
  try {
    const res = await fetch(`${supabaseUrl()}/storage/v1/object/bag-images/${path}`, {
      method: 'POST',
      headers: { apikey: anonKey(), Authorization: `Bearer ${accessToken}`, 'Content-Type': out.type, 'Cache-Control': '31536000', 'x-upsert': 'false' },
      body: out.blob,
    });
    if (!res.ok) return { ok: false, message: res.status === 403 ? 'Tài khoản không có quyền tải ảnh cho cửa hàng này.' : 'Tải ảnh lên thất bại, vui lòng thử lại.' };
  } catch {
    return { ok: false, message: 'Mất kết nối mạng khi tải ảnh, vui lòng thử lại.' };
  }
  return { ok: true, url: `${supabaseUrl()}/storage/v1/object/public/bag-images/${path}`, bytes: out.blob.size };
}
