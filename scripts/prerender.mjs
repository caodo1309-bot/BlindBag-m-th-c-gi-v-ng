// Chạy sau `vite build`:
//   1) chèn HTML landing dựng sẵn vào dist/index.html (#root) → SEO + nội dung hiện ngay trước khi JS chạy
//   2) chèn JSON-LD FAQPage sinh từ cùng nguồn nội dung với FAQ hiển thị
//   3) chèn <link rel="preload"> cho font dùng ở màn hình đầu (tên file có hash do Vite đặt)
// Trên trình duyệt, React (createRoot) thay phần dựng sẵn bằng bản tương tác dùng state thật.
import { readdir, readFile, writeFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createServer } from 'vite';
import { SITE_URL } from './site.mjs';
const BASE = process.env.BASE_PATH || '/'; // phải khớp `base` trong vite.config.js
// Hero dùng chữ thường (400) và tiêu đề rất đậm (800); tiếng Việt cần cả bộ latin lẫn vietnamese.
const PRELOAD_FONTS = ['latin-400', 'vietnamese-400', 'latin-800', 'vietnamese-800'];

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { renderLanding, faqJsonLd } = await vite.ssrLoadModule('/src/components/landing/prerender.jsx');
  const file = new URL('../dist/index.html', import.meta.url);
  let html = await readFile(file, 'utf8');

  if (!html.includes('<div id="root"></div>')) throw new Error('Không tìm thấy <div id="root"></div> trong dist/index.html');
  // Chạy đúng khối <script> cấu hình đầu index.html trong sandbox để lấy BLINDBAG_CONFIG.landing.
  const cfgScript = html.match(/<script>\s*(window\.BLINDBAG_CONFIG\s*=[\s\S]*?)<\/script>/);
  if (!cfgScript) throw new Error('Không tìm thấy khối window.BLINDBAG_CONFIG trong index.html');
  const sandbox = { window: {} };
  vm.runInNewContext(cfgScript[1], sandbox, { timeout: 100 });
  const landingConfig = sandbox.window.BLINDBAG_CONFIG?.landing ?? {};
  html = html.replace('<div id="root"></div>', () => `<div id="root"><div data-prerender>${renderLanding(landingConfig)}</div></div>`);

  const ld = JSON.stringify(faqJsonLd(SITE_URL)).replace(/</g, '\\u003c');
  html = html.replace('</head>', () => `<script type="application/ld+json">${ld}</script>\n</head>`);

  const assets = await readdir(new URL('../dist/assets/', import.meta.url));
  const links = PRELOAD_FONTS.map((key) => {
    const name = assets.find((f) => f.startsWith(`be-vietnam-pro-${key}-`) && f.endsWith('.woff2'));
    if (!name) throw new Error(`Không tìm thấy font ${key} trong dist/assets`);
    return `<link rel="preload" href="${BASE}assets/${name}" as="font" type="font/woff2" crossorigin>`;
  });
  if (!html.includes('<!--FONT_PRELOADS-->')) throw new Error('Thiếu <!--FONT_PRELOADS--> trong index.html');
  html = html.replace('<!--FONT_PRELOADS-->', links.join('\n'));

  await writeFile(file, html);
  console.log(`✓ prerender landing: ${(html.length / 1024).toFixed(1)} kB · preload ${links.length} font`);
} finally {
  await vite.close();
}
