// Nén sẵn các file trong dist/assets thành .gz và .br (mức nén cao nhất) để Nginx phục vụ thẳng
// bằng `gzip_static on;` / `brotli_static on;` — không tốn CPU nén mỗi lượt tải.
// Chỉ nén /assets (tên có hash, không bao giờ sửa tay). KHÔNG nén index.html vì file này có thể được
// chỉnh trực tiếp trên server (window.BLINDBAG_CONFIG) — bản .gz cũ sẽ bị phục vụ nhầm.
// Vercel / Netlify tự nén nên bỏ qua các file này.
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const DIR = new URL('../dist/assets/', import.meta.url);
const COMPRESSIBLE = /\.(?:js|mjs|css|svg|json|txt|xml|map)$/i; // woff2/png/jpg đã nén sẵn
const MIN_BYTES = 1024;

let count = 0;
let raw = 0;
let br = 0;
for (const name of await readdir(DIR)) {
  if (!COMPRESSIBLE.test(name)) continue;
  const path = new URL(name, DIR);
  if ((await stat(path)).size < MIN_BYTES) continue;
  const data = await readFile(path);
  const gz = gzipSync(data, { level: 9 });
  const brotli = brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: data.length } });
  await writeFile(new URL(`${name}.gz`, DIR), gz);
  await writeFile(new URL(`${name}.br`, DIR), brotli);
  count += 1;
  raw += data.length;
  br += brotli.length;
}
console.log(`✓ precompress: ${count} file · ${(raw / 1024).toFixed(1)} kB → brotli ${(br / 1024).toFixed(1)} kB`);
