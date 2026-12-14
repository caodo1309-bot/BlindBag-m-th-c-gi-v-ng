# Google Maps cho BlindBag: cấu hình ở mức $0

## Tính năng nào tốn lượt gọi API?

| Tính năng | Cách làm | Tốn lượt Google? |
|---|---|---|
| Khoảng cách tới quán | Công thức Haversine trên trình duyệt (`haversineKm` trong `src/utils/timeAndFormat.js`), vị trí lấy từ `navigator.geolocation` | **Không** |
| Nút "Chỉ đường tới quán" | Link Maps URLs `https://www.google.com/maps/dir/?api=1&destination=lat,lng` (mở web hoặc app Google Maps) | **Không**, không cần key |
| Chế độ "Bản đồ" | Maps JavaScript API, **chỉ nạp khi người dùng bấm "Bản đồ"** | 1 lượt *Dynamic Maps* mỗi lần mở bản đồ |

Script Google Maps không bao giờ được nạp ở trang giới thiệu, ở danh sách, hay sau khi F5. Trang luôn mở lại ở chế độ "Danh sách".

Theo bảng giá Google Maps Platform (từ 03/2025), *Dynamic Maps* được miễn phí 10.000 lượt/tháng. Giới hạn 300 lượt/ngày (khoảng 9.300 lượt/tháng) nằm dưới mức miễn phí, nên chi phí vẫn là $0. Bảng giá có thể thay đổi, hãy kiểm tra lại tại <https://mapsplatform.google.com/pricing/>.

---

## 1. Tạo API key
1. Vào <https://console.cloud.google.com/>, tạo Project mới, ví dụ `blindbag-maps`.
2. Vào **Billing** và liên kết tài khoản thanh toán. Google yêu cầu bước này kể cả khi bạn chỉ dùng trong hạn mức miễn phí.
3. Vào **APIs & Services → Library**, tìm **Maps JavaScript API** và bấm **Enable**. Chỉ bật đúng API này.
4. Vào **APIs & Services → Credentials → Create credentials → API key**, rồi sao chép key (dạng `AIza…`).
5. (Khuyên dùng) Vào **Google Maps Platform → Map management → Create Map ID**, chọn loại *JavaScript* / *Vector*. Map ID dùng cho ghim hiển thị giá (Advanced Markers) và miễn phí. Nếu bỏ qua bước này, app dùng `DEMO_MAP_ID` của Google, đủ để chạy thử.

## 2. Giới hạn key (bắt buộc)
Key Maps JS nằm trong file JavaScript công khai, nên ai mở trang cũng xem được. Giới hạn key là cách để người khác không dùng được nó.

Vào **Credentials**, bấm vào key vừa tạo:
- **Application restrictions → Websites (HTTP referrers)**, thêm từng dòng:
  ```
  https://blindbag.vn/*
  https://www.blindbag.vn/*
  https://ten-du-an.vercel.app/*
  http://localhost:5173/*
  http://localhost:4173/*
  ```
  Thay bằng tên miền thật. Không thêm `*.vercel.app/*`, vì như vậy ai deploy lên Vercel cũng dùng được key của bạn. Nên dùng key riêng cho dev (localhost) và cho production.
- **API restrictions → Restrict key**, chỉ chọn **Maps JavaScript API**.
- Bấm **Save**. Thay đổi mất vài phút mới có hiệu lực.

## 3. Đặt quota tối đa 300 lượt/ngày
1. Vào **APIs & Services → Enabled APIs & services → Maps JavaScript API → tab Quotas & System Limits**.
2. Chọn dòng **Map loads per day**, bấm ⋮ → **Edit quota**, nhập **300**, rồi bấm **Submit request**.
3. Khi hết 300 lượt trong ngày, Google ngừng phục vụ bản đồ và không phát sinh phí. Ứng dụng tự hiện thông báo dự phòng; danh sách quán, khoảng cách và nút chỉ đường vẫn hoạt động.
4. (Nên làm) Vào **Billing → Budgets & alerts**, tạo ngân sách ví dụ 1 USD, có cảnh báo ở mức 50% / 90% / 100%.

## 4. Đưa key vào dự án
**Chạy local:**
```bash
cp .env.example .env
```
Mở file `.env` và điền:
```
VITE_GOOGLE_MAPS_API_KEY=AIza...
VITE_GOOGLE_MAPS_MAP_ID=abc123...   # tùy chọn
```
Sau đó chạy lại `npm run dev`. Vite chỉ đọc `.env` lúc khởi động hoặc build. File `.env` đã nằm trong `.gitignore`, nên không bị commit.

**Vercel:** vào **Project → Settings → Environment Variables**, thêm `VITE_GOOGLE_MAPS_API_KEY` (và `VITE_GOOGLE_MAPS_MAP_ID` nếu có), rồi **Redeploy**.

**Netlify:** vào **Site configuration → Environment variables**, thêm biến tương tự, rồi bấm **Deploys → Trigger deploy**.

**VPS:** đặt `.env` trên máy build, hoặc chạy:
```bash
VITE_GOOGLE_MAPS_API_KEY=AIza... ./deploy/deploy-vps.sh
```

## 5. Content-Security-Policy
`vercel.json`, `netlify.toml` và `deploy/nginx-blindbag.conf` đã cho phép sẵn các tên miền Google Maps cần dùng:
- `maps.googleapis.com` và `*.gstatic.com` cho script
- `*.googleapis.com`, `*.gstatic.com`, `*.google.com`, `*.ggpht.com` cho ảnh bản đồ
- `fonts.googleapis.com` / `fonts.gstatic.com` cho font của bản đồ
- `blob:` cho worker

Nếu sửa CSP, hãy sửa đồng thời cả 3 file.

## 6. Kiểm tra nhanh
- Mở trang, vào **DevTools → Network**, lọc theo `maps.googleapis`. Ở landing và ở chế độ Danh sách **không có request nào**. Request chỉ xuất hiện sau khi bấm **Bản đồ**.
- Nếu bản đồ báo **"Google Maps từ chối API key"**, kiểm tra theo thứ tự:
  1. Key đúng chưa.
  2. Đã bật Maps JavaScript API chưa.
  3. Đã liên kết thanh toán chưa.
  4. Tên miền đang mở có nằm trong danh sách HTTP referrer không.

  Console sẽ ghi mã lỗi cụ thể, ví dụ `RefererNotAllowedMapError` hoặc `ApiNotActivatedMapError`.
- Định vị GPS chỉ chạy trên **HTTPS** hoặc `localhost`. Trên HTTP, app hiển thị khoảng cách tính từ trung tâm Quận 1.
