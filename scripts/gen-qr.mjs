// Chạy trước `vite build`: sinh mã QR (SVG, quét được) dẫn tới ứng dụng web cho khối "Tải ứng dụng"
// ở Trang chủ → public/qr-tai-ung-dung.svg. Sinh lúc build nên bản web không cần thư viện QR.
import { writeFile } from 'node:fs/promises';
import QRCode from 'qrcode';
import { SITE_URL } from './site.mjs';

const target = `${SITE_URL}#app`;
const svg = await QRCode.toString(target, { type: 'svg', errorCorrectionLevel: 'M', margin: 2, color: { dark: '#134E4A', light: '#FFFFFF' } });
await writeFile(new URL('../public/qr-tai-ung-dung.svg', import.meta.url), svg);
console.log(`✓ QR tải ứng dụng → ${target}`);
