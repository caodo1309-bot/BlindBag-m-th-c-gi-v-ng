# BlindBag – Ẩm thực giờ vàng

Landing page + demo ứng dụng săn **túi bất ngờ cuối ngày** tại TP.HCM, trong một SPA duy nhất
(React 18 + Vite 5 + Tailwind CSS 3 + lucide-react). Tên ngắn trên icon/nhãn app: **BlindBag**.

> Toàn bộ cửa hàng, giá, thanh toán, hoàn tiền, thời gian mô phỏng, thông báo, đánh giá và chỉ số tác động
> đều là dữ liệu mẫu chạy trong trình duyệt, phục vụ giới thiệu và kiểm thử. Không có giao dịch thật.

## Chạy local

```bash
npm install
cp .env.example .env   # (tùy chọn) điền VITE_GOOGLE_MAPS_API_KEY để bật chế độ Bản đồ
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
| `#app` · `#app-orders` · `#app-wallet` · `#app-impact` | Demo · Khách hàng (Khám phá / Đơn của tôi / Ví / Tác động) |
| `#app-merchant` | Demo · Cửa hàng (MyStore) |

State (`state.ui.view`, `mode`, `tab`) là nguồn sự thật; hash chỉ phản chiếu state (`src/hooks/useViewSync.js`).
Dữ liệu lưu trong `localStorage["blindbag_goldhour_v1"]` (`src/store/persistence.js`).

## Ví BlindBag (In-App Wallet)

Ví khách hàng (nạp qua VietQR/PayOS, đặt túi 1 chạm, hoàn 100% tức thì khi quán hết suất) và ví cửa hàng (doanh thu tạm giữ tới khi giao túi, rút tiền về ngân hàng có Admin duyệt).
- Backend Supabase: `supabase/wallet_schema.sql` (bảng, RLS, RPC sổ cái) + `supabase/functions/payos-webhook`.
- Bản demo chạy trên sổ cái cục bộ cùng quy tắc. Xem **[`deploy/WALLET.md`](deploy/WALLET.md)**.

## Deploy & hiệu năng

Thư mục đầu ra: **`dist/`** · lệnh build: **`npm run build`** (vite build → prerender landing → nén sẵn `.br`/`.gz`).

| Nền tảng | File cấu hình |
|---|---|
| Vercel | `vercel.json`: SPA rewrite, cache 1 năm cho `/assets`, header bảo mật |
| Netlify | `netlify.toml`: build, redirect `/* → /index.html 200`, header |
| Hostinger (hosting web) | `public/.htaccess` + GitHub Actions `.github/workflows/deploy-hostinger.yml` → nhánh `hostinger` |
| VPS Ubuntu + Nginx | `deploy/nginx-blindbag.conf` + `deploy/deploy-vps.sh` |
| GitHub Pages / thư mục con / mở file | `npm run build:portable` (đường dẫn tương đối `./`) |

Xem hướng dẫn từng bước, lệnh Certbot và cách kiểm tra Lighthouse trong **[`deploy/DEPLOY.md`](deploy/DEPLOY.md)**.

### Bản đồ & chỉ đường (Google Maps, $0 giai đoạn đầu)
- Khoảng cách tới quán được tính bằng Haversine trên trình duyệt, từ vị trí GPS. Nếu người dùng từ chối GPS, app dùng trung tâm Quận 1. Không gọi API.
- Nút **Chỉ đường tới quán** mở link Google Maps URLs, miễn phí và không cần key.
- Chế độ **Bản đồ** ở màn hình Khám phá chỉ nạp Maps JavaScript API khi người dùng bấm. Key đọc từ `VITE_GOOGLE_MAPS_API_KEY` (xem `.env.example`).
- Cách lấy key, giới hạn HTTP referrer và đặt quota 300 lượt/ngày: xem **[`deploy/GOOGLE-MAPS.md`](deploy/GOOGLE-MAPS.md)**.

Các tối ưu hiệu năng đang áp dụng:
- Tách vendor (`vendor-react`, `vendor-icons`).
- Lazy-load Demo (ConsumerApp/MerchantApp, Navbar, NotificationCenter…) kèm khung loading tiếng Việt và prefetch khi rảnh.
- Font Be Vietnam Pro tự host, có preload, và font dự phòng đã căn số đo để CLS = 0.
- Bỏ `console.log`/`debugger` khi build production.

Trước khi lên tên miền thật: thay `https://blindbag.example/` trong `index.html` (canonical, Open Graph,
JSON-LD), `public/robots.txt`, `public/sitemap.xml`, `SITE_URL` trong `scripts/prerender.mjs`, và `blindbag.vn` trong file Nginx.

## Ứng dụng Android / iOS (Capacitor)

Đóng gói thành app `.aab` / `.ipa`: xem **deploy/MOBILE-APP.md**. Tóm tắt:

```bash
npm run build && npx cap add android && npx cap sync && node scripts/cap-native-setup.mjs
```

Trong app native: bỏ qua landing, GPS qua `@capacitor/geolocation`, thông báo đẩy nhắc 15 phút trước giờ hết nhận túi,
Cài đặt tài khoản & Bảo mật có **Xóa vĩnh viễn tài khoản** (`supabase/account_deletion_rpc.sql`).

## Nhờ Shipper lấy hộ (0đ phí API)

Đơn đang chờ nhận có nút **Nhờ Shipper lấy hộ** (`src/components/consumer/BookShipperModal.jsx`): cảnh báo giờ nên đặt xe,
thông tin lấy hàng sao chép 1 chạm, mở nhanh Grab / Ahamove (app nếu đã cài, không thì trang web) và chỉ đường Google Maps.
Không gọi API giao hàng nào: khách tự đặt xe và tự trả phí ship. Khi khách mở app giao hàng, đơn được đánh dấu
`pickupMethod: 'shipper'` để MyStore thấy *"Khách nhờ tài xế lấy hộ"* (SQL: cột `orders.pickup_method`, RPC `set_order_pickup_method`).

