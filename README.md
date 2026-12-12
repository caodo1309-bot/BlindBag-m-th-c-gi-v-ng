# BlindBag – Ẩm thực giờ vàng

Landing page + demo ứng dụng săn **túi bất ngờ cuối ngày** tại TP.HCM, trong một SPA duy nhất
(React 18 + Vite 5 + Tailwind CSS 3 + lucide-react). Tên ngắn trên icon/nhãn app: **BlindBag**.

> Toàn bộ cửa hàng, giá, thanh toán, hoàn tiền, thời gian mô phỏng, thông báo, đánh giá và chỉ số tác động
> đều là dữ liệu mẫu chạy trong trình duyệt, phục vụ giới thiệu và kiểm thử. Không có giao dịch thật.

## Chạy local

```bash
npm install
npm run dev       # http://localhost:5173
npm run lint      # ESLint: import/export, biến không dùng, rules-of-hooks (0 cảnh báo)
npm run build     # vite build + dựng sẵn HTML landing cho SEO → dist/
npm run preview   # xem bản build ở http://localhost:4173
```

Yêu cầu Node.js ≥ 18.18.

## Góc nhìn & đường dẫn

| URL hash | Màn hình |
|---|---|
| `#landing`, `#cau-hoi`, `#tui-dang-ban`… | Trang giới thiệu |
| `#app` · `#app-orders` · `#app-impact` | Demo · Khách hàng (Khám phá / Đơn của tôi / Tác động) |
| `#app-merchant` | Demo · Cửa hàng (MyStore) |

State (`state.ui.view`, `mode`, `tab`) là nguồn sự thật; hash chỉ phản chiếu state (`src/hooks/useViewSync.js`).
Dữ liệu lưu trong `localStorage["blindbag_goldhour_v1"]` (`src/store/persistence.js`).

## Deploy & hiệu năng

Thư mục đầu ra: **`dist/`** · lệnh build: **`npm run build`** (vite build → prerender landing → nén sẵn `.br`/`.gz`).

| Nền tảng | File cấu hình |
|---|---|
| Vercel | `vercel.json`: SPA rewrite, cache 1 năm cho `/assets`, header bảo mật |
| Netlify | `netlify.toml`: build, redirect `/* → /index.html 200`, header |
| VPS Ubuntu + Nginx | `deploy/nginx-blindbag.conf` + `deploy/deploy-vps.sh` |
| GitHub Pages / thư mục con / mở file | `npm run build:portable` (đường dẫn tương đối `./`) |

Xem hướng dẫn từng bước, lệnh Certbot và cách kiểm tra Lighthouse trong **[`deploy/DEPLOY.md`](deploy/DEPLOY.md)**.

Các tối ưu hiệu năng đang áp dụng:
- Tách vendor (`vendor-react`, `vendor-icons`).
- Lazy-load Demo (ConsumerApp/MerchantApp, Navbar, NotificationCenter…) kèm khung loading tiếng Việt và prefetch khi rảnh.
- Font Be Vietnam Pro tự host, có preload, và font dự phòng đã căn số đo để CLS = 0.
- Bỏ `console.log`/`debugger` khi build production.

Trước khi lên tên miền thật: thay `https://blindbag.example/` trong `index.html` (canonical, Open Graph,
JSON-LD), `public/robots.txt`, `public/sitemap.xml`, `SITE_URL` trong `scripts/prerender.mjs`, và `blindbag.vn` trong file Nginx.
