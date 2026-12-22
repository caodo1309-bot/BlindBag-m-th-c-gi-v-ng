# BlindBag – Ẩm thực giờ vàng

Landing page + demo ứng dụng săn **túi bất ngờ cuối ngày** trên khắp Việt Nam (34 tỉnh, thành phố), trong một SPA duy nhất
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
| `#landing`, `#cach-hoat-dong`, `#danh-cho-cua-hang`, `#chi-so-tac-dong`, `#cau-hoi`… | Trang chủ |
| `#app` · `#app-orders` · `#app-wallet` · `#app-impact` | Demo · Khách hàng (Khám phá / Đơn của tôi / Ví / Tác động) |
| `#app-merchant` | Demo · Cửa hàng (MyStore) |

State (`state.ui.view`, `mode`, `tab`) là nguồn sự thật; hash chỉ phản chiếu state (`src/hooks/useViewSync.js`).
Dữ liệu lưu trong `localStorage["blindbag_goldhour_v1"]` (`src/store/persistence.js`).

## Ví BlindBag (In-App Wallet)

Ví khách hàng (nạp qua VietQR/PayOS, đặt túi 1 chạm, hoàn 100% tức thì khi quán hết suất) và ví cửa hàng (doanh thu tạm giữ tới khi giao túi, rút tiền về ngân hàng có Admin duyệt).
- Backend Supabase: `supabase/wallet_schema.sql` (bảng, RLS, RPC sổ cái) + `supabase/functions/payos-webhook`.
- Bản demo chạy trên sổ cái cục bộ cùng quy tắc. Xem **[`deploy/WALLET.md`](deploy/WALLET.md)**.

## Toàn quốc (34 tỉnh, thành phố)

- Nút 📍 ở đầu màn Khám phá: chọn **Tỉnh/Thành → Khu vực** (`src/components/common/LocationPickerModal.jsx`,
  dữ liệu nhẹ `src/data/vietnamLocations.js`) hoặc **Gần tôi** (GPS, bán kính 2–50 km). Lựa chọn lưu ở
  `localStorage["blindbag_area_v1"]` (`src/store/areaPreference.js`).
- Khu vực chưa có quán → "BlindBag sắp có mặt tại …" với danh sách chờ và form đăng ký đối tác điền sẵn tỉnh.
- Địa chỉ cửa hàng (form đối tác + MyStore): Tỉnh/Thành → Khu vực → Phường/Xã → Số nhà, tên đường → ghim tọa độ
  (GPS hoặc dán link Google Maps, xem trước bằng bản đồ nhúng — 0đ API).
- Backend: `supabase/schema_nationwide.sql` — cột địa chỉ chuẩn hóa, `vn_provinces`, `merchant_applications`,
  `area_waitlist`, RPC `get_nearby_bags` (Haversine + chỉ mục GiST, không cần PostGIS; ~1 ms trên 20.000 quán).
  Chạy **sau** `wallet_schema.sql` và `account_deletion_rpc.sql`.
- Chưa cấu hình Supabase: danh sách chờ và đơn đối tác được lưu trên thiết bị (chế độ demo).

## Trang chủ (landing)

`src/pages/LandingPage.jsx` ghép các section trong `src/components/landing/`:
Header dính đỉnh (4 liên kết neo, Đăng nhập, Đăng ký đối tác, Mở ứng dụng) → Hero (chọn tỉnh/thành xem phủ sóng,
mockup thẻ túi) → Số liệu tác động → 3 bước → Danh mục & túi mẫu (ghi rõ "ví dụ minh họa") → Dành cho cửa hàng
(tab Tiệm bánh / Quán cà phê / Siêu thị, form đối tác tải trễ) → Hoàn tiền, nhận tại quầy, dị ứng → Tải app iOS / Android
+ mã QR → Hỏi đáp → Chân trang (`/privacy`, `/terms`, email).

- Câu chữ: `src/components/landing/landingContent.js` (FAQ dùng chung cho JSON-LD FAQPage).
- Cấu hình **không cần build lại**: `window.BLINDBAG_CONFIG.landing` trong `index.html` — link App Store / Google Play
  (trống = "Sắp ra mắt"), email hỗ trợ / đối tác, và số liệu tác động thật (`null` = chưa công bố, thẻ hiện cam kết
  sản phẩm thay vì con số). Kiểm tra kiểu ở `src/config/landing.js`.
- Phủ sóng theo tỉnh lấy thật từ RPC `get_nearby_bags` khi đã cấu hình Supabase; chưa cấu hình thì chỉ hiện lời mời mở app.
- App Android/iOS (Capacitor) luôn mở thẳng vào ứng dụng, không có trang chủ.
- Tên miền: `scripts/site.mjs` (+ canonical/og trong `index.html`, `robots.txt`, `sitemap.xml`). Mã QR sinh lúc build
  (`scripts/gen-qr.mjs` → `public/qr-tai-ung-dung.svg`).

## MyStore — Quản lý sản phẩm & thiết lập giá

MyStore có 4 tab (`src/components/merchant/MerchantApp.jsx`, hash `#app-merchant`, `#app-merchant-products`,
`#app-merchant-orders`, `#app-merchant-settings`):

- **Hôm nay** (`MerchantTodayTab.jsx`): túi đã bán / tổng suất, đơn chờ nhận, doanh thu ròng ước tính;
  [-1]/[+1] tồn kho một chạm; "Báo hết hàng hôm nay" hủy đơn chờ và hoàn tiền vào Ví khách.
- **Sản phẩm & Giá** (`MerchantBagsTab.jsx` + `BagFormModal.jsx`): tạo / sửa / nhân bản / bật-tắt mở bán.
  Form có 6 danh mục, mô tả, tag dị ứng & chế độ ăn, ảnh (chụp hoặc chọn từ máy, nén WebP ≤ 720 px; hoặc ảnh mẫu
  minh họa theo danh mục), giá gốc / giá giờ vàng tự định dạng `45.000`, % giảm, gợi ý 40–60%, bảng
  "khách trả | phí nền tảng | quán thực nhận vào Ví", số túi mỗi ngày, giờ mở bán, khung giờ nhận, "Lặp lại mỗi ngày".
  Kiểm tra dữ liệu: `src/utils/bagForm.js`.
- **Đơn hàng tại quầy** (`MerchantOrdersTab.jsx`): lọc Đang chờ nhận / Đã giao / Đã hủy & hoàn tiền, tìm theo mã
  hoặc 4 số cuối, nhãn "Khách nhờ tài xế lấy hộ".
- **Ví & Cài đặt** (`MerchantSettingsTab.jsx`): Ví cửa hàng, số điện thoại, địa chỉ chuẩn hóa, lịch bán trong tuần.
- Sang ngày mới, túi "Lặp lại mỗi ngày" tự về số túi mặc định; túi đang tạm ẩn giữ 0.
- Ảnh chỉ tải lên Supabase Storage (bucket `bag-images`, thư mục `<store_id>/`) khi đăng nhập với cửa hàng thật;
  chế độ demo lưu ảnh đã nén trên thiết bị.
- Backend: `supabase/merchant_bags_upgrade.sql` — cột mới cho `bags`, ràng buộc giá/số lượng, RPC
  `merchant_upsert_bag`, `merchant_set_bag_active`, `merchant_adjust_bag_quantity`, `reset_recurring_bags`,
  bucket `bag-images` + RLS. Chạy **sau** `schema_nationwide.sql` (chạy lại nationwide thì chạy lại file này).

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

Trước khi lên tên miền thật: thay `https://thucungani.site/` trong `index.html` (canonical, Open Graph,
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

