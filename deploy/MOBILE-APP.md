# Đóng gói BlindBag thành ứng dụng Android (.aab) và iOS (.ipa) bằng Capacitor

Web app (React + Vite) build ra `dist/`. Capacitor chép `dist/` vào hai dự án native rồi chạy trong WebView.
Cùng một mã nguồn dùng cho cả web thucungani.site lẫn app trên cửa hàng ứng dụng.

| Thành phần | File |
|---|---|
| Cấu hình app (appId `vn.blindbag.app`, màn hình chờ, thanh trạng thái) | `capacitor.config.ts` |
| Nhận biết web / native | `src/utils/platform.js` (`isNative()`, `getPlatform()`) |
| Định vị: plugin native, web dùng `navigator.geolocation` | `src/hooks/useUserLocation.js` |
| Thông báo đẩy + lưu `device_token` | `src/services/pushNotifications.js` + RPC `register_device` |
| Xóa tài khoản trong app | `src/components/common/AccountSettingsModal.jsx` + `supabase/account_deletion_rpc.sql` |
| Chính sách bảo mật / Điều khoản (bản nháp) | `public/chinh-sach-bao-mat.html`, `public/dieu-khoan-su-dung.html` |
| Thêm quyền vị trí / thông báo vào dự án native | `scripts/cap-native-setup.mjs` |

## Khác biệt khi chạy trong app native

- **Không có Trang giới thiệu (landing).** App mở thẳng vào Khám phá; nút "Trang giới thiệu" bị ẩn,
  link `#landing` được chuyển về app. Lý do: Apple Guideline 4.2 (Minimum Functionality) từ chối app
  chỉ "bọc" một website marketing.
- **Vùng an toàn:** `viewport-fit=cover` và `env(safe-area-inset-*)` cho header, thanh tab dưới đáy và các khung trượt.
- **Ô nhập chữ ≥ 16px** nên iOS không tự phóng to; tắt bôi đen chữ khi chạm giữ nút (vẫn chọn được chữ trong ô nhập).
- **Hỏi quyền thông báo đúng ngữ cảnh:** chỉ hỏi sau lần đặt túi thành công đầu tiên, hoặc khi người dùng bấm
  "Bật" trong Cài đặt tài khoản. Không hỏi ngay khi mở app.

## Yêu cầu máy

- Node.js **20 trở lên** (Capacitor 7).
- Android: Android Studio (Ladybug trở lên), JDK 21.
- iOS: **máy Mac**, Xcode 16 trở lên, CocoaPods (`sudo gem install cocoapods`), tài khoản Apple Developer.

## Các bước (chạy trong thư mục dự án)

### 1. Cài thư viện và build web

```bash
npm ci
```

```bash
npm run build
```

### 2. Android

```bash
npx cap add android
```

```bash
npx cap sync android
```

```bash
node scripts/cap-native-setup.mjs
```

```bash
npx cap open android
```

Trong Android Studio: **Build → Generate Signed App Bundle / APK → Android App Bundle** → tạo hoặc chọn keystore
→ bản `release` → được file `android/app/release/app-release.aab` để tải lên Google Play Console.
Giữ keystore và mật khẩu cẩn thận, **không commit** vào Git: mất keystore là không cập nhật được app.

Thông báo đẩy trên Android cần Firebase: tạo app Android `vn.blindbag.app` trong Firebase Console, tải
`google-services.json` và đặt vào `android/app/` (không commit nếu repo công khai). Thiếu file này app vẫn chạy,
chỉ là không đăng ký được thông báo.

### 3. iOS (trên máy Mac)

```bash
npx cap add ios
```

```bash
npx cap sync ios
```

```bash
node scripts/cap-native-setup.mjs
```

```bash
npx cap open ios
```

Trong Xcode:

1. Chọn target **App** → **Signing & Capabilities** → chọn Team, Bundle Identifier `vn.blindbag.app`.
2. **+ Capability** → **Push Notifications** và **Background Modes → Remote notifications**.
3. Thêm vào `ios/App/App/AppDelegate.swift` hai hàm chuyển token APNs cho Capacitor
   (theo hướng dẫn của plugin `@capacitor/push-notifications`):

   ```swift
   func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
       NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
   }
   func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
       NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
   }
   ```
4. Chọn thiết bị **Any iOS Device (arm64)** → **Product → Archive** → **Distribute App → App Store Connect**
   (Xcode tạo và tải file .ipa lên App Store Connect / TestFlight).

### 4. Sau mỗi lần sửa mã nguồn web

```bash
npm run cap:sync
```

(= `npm run build` + `npx cap sync` + thêm quyền native). Sau đó build lại trong Android Studio / Xcode.

## Biểu tượng và màn hình chờ

Đặt `resources/icon.png` (1024×1024, không trong suốt) và `resources/splash.png` (2732×2732, logo giữa nền
`#0F5132`), rồi:

```bash
npx @capacitor/assets generate --iconBackgroundColor '#0F5132' --splashBackgroundColor '#0F5132'
```

## Backend cần có trước khi nộp lên cửa hàng

1. Chạy `supabase/wallet_schema.sql` → `supabase/account_deletion_rpc.sql` → `supabase/schema_nationwide.sql` → `supabase/merchant_bags_upgrade.sql` trong SQL Editor của Supabase.
2. Trong file `.env` lúc build app: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (khóa công khai, được RLS bảo vệ).
   **Không bao giờ** đặt service_role key, khóa MoMo/PayOS vào `.env` của app.
3. Nhắc 15 phút trước giờ hết nhận túi: một Edge Function chạy theo lịch (pg_cron mỗi phút) tìm đơn
   `paid_pending_pickup` có `pickup_end` trong 15–16 phút tới, đọc `user_devices.device_token` của khách
   (quyền service_role) và gửi qua FCM HTTP v1 (Android) / APNs (iOS). Khóa FCM/APNs nằm trong Supabase Secrets.
4. Bản demo hiện tại **chưa có đăng nhập**: xóa tài khoản trong demo chỉ xóa dữ liệu trên máy. Khi thêm Supabase
   Auth, gọi `deleteMyAccountRemote(session.access_token)` trong `src/services/account.js` trước khi xóa dữ liệu
   cục bộ, và `syncDeviceToken(session.access_token)` sau khi đăng nhập.

## Danh sách kiểm tra khi nộp App Store / Google Play

- [ ] **Xóa tài khoản trong app** (Apple 5.1.1(v), Google Play): Tài khoản → Cài đặt tài khoản & Bảo mật →
      Xóa vĩnh viễn tài khoản. Có kiểm tra đơn chờ nhận / số dư trước khi xóa, xác nhận bằng chữ "XOA".
- [ ] **Link Chính sách bảo mật** trong app, trên trang cửa hàng và trong App Store Connect / Play Console
      (dùng `https://<tên miền>/chinh-sach-bao-mat.html`). Hoàn thiện các chỗ `[ … ]` và nhờ luật sư rà soát.
- [ ] **Thanh toán:** túi thực phẩm là **hàng hóa vật lý nhận tại cửa hàng** → dùng MoMo/VietQR/số dư thanh toán,
      không phải In-App Purchase (Apple 3.1.3(e) / 3.1.5, Google Play Payments policy). Mọi chỗ mô tả số dư dùng câu:
      "Số dư thanh toán & hoàn tiền dùng riêng cho việc đặt giữ chỗ thực phẩm vật lý tại các cửa hàng đối tác của
      BlindBag". Không gọi số dư là xu, điểm, tiền ảo; không bán nội dung/tính năng số bằng số dư.
- [ ] **Quyền riêng tư:** khai báo App Privacy (Apple) / Data safety (Google): vị trí (chính xác, không liên kết
      danh tính, chỉ tính khoảng cách), thông tin liên hệ, lịch sử mua hàng, mã thiết bị (thông báo).
- [ ] **Tài khoản thử cho người duyệt app** với số dư mẫu và một cửa hàng mẫu.
- [ ] Gỡ các phần chỉ dành cho demo trước khi phát hành thật: nút "Đặt lại dữ liệu mẫu", bảng kiểm thử thời gian,
      nút "giả lập" nạp tiền / hoàn số dư.
