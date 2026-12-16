// Thêm quyền native mà các plugin Capacitor cần vào dự án android/ và ios/ (chạy lại nhiều lần an toàn).
// Chạy sau `npx cap add android` / `npx cap add ios` (npm run cap:sync đã gọi sẵn):
//   node scripts/cap-native-setup.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ANDROID_MANIFEST = 'android/app/src/main/AndroidManifest.xml';
const IOS_PLIST = 'ios/App/App/Info.plist';

const ANDROID_PERMISSIONS = [
  'android.permission.ACCESS_COARSE_LOCATION', // @capacitor/geolocation: khoảng cách tới quán
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.POST_NOTIFICATIONS',     // Android 13+: nhắc 15 phút trước giờ hết nhận túi
];

const IOS_KEYS = {
  NSLocationWhenInUseUsageDescription:
    'BlindBag dùng vị trí của bạn khi đang mở ứng dụng để tính khoảng cách và chỉ đường tới cửa hàng gần nhất.',
  ITSAppUsesNonExemptEncryption: false, // chỉ dùng HTTPS chuẩn → không cần hồ sơ xuất khẩu mã hóa
};

let changed = 0;

if (existsSync(ANDROID_MANIFEST)) {
  let xml = readFileSync(ANDROID_MANIFEST, 'utf8');
  for (const perm of ANDROID_PERMISSIONS) {
    if (xml.includes(`"${perm}"`)) continue;
    xml = xml.replace('</manifest>', `    <uses-permission android:name="${perm}" />\n</manifest>`);
    changed += 1;
  }
  if (!xml.includes('android.hardware.location.gps')) {
    // Không bắt buộc GPS phần cứng: máy không có GPS vẫn cài được từ Google Play.
    xml = xml.replace('</manifest>', '    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n</manifest>');
    changed += 1;
  }
  writeFileSync(ANDROID_MANIFEST, xml);
  console.log(`✓ Android: ${ANDROID_MANIFEST}`);
} else {
  console.log('· Chưa có android/ — bỏ qua (chạy `npx cap add android` trước).');
}

if (existsSync(IOS_PLIST)) {
  let plist = readFileSync(IOS_PLIST, 'utf8');
  for (const [key, value] of Object.entries(IOS_KEYS)) {
    if (plist.includes(`<key>${key}</key>`)) continue;
    const val = typeof value === 'boolean' ? `<${value}/>` : `<string>${value}</string>`;
    plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>${key}</key>\n\t${val}\n</dict>\n</plist>\n`);
    changed += 1;
  }
  writeFileSync(IOS_PLIST, plist);
  console.log(`✓ iOS: ${IOS_PLIST}`);
} else {
  console.log('· Chưa có ios/ — bỏ qua (chạy `npx cap add ios` trên máy Mac trước).');
}

console.log(changed ? `Đã thêm ${changed} mục quyền.` : 'Quyền native đã đầy đủ, không cần thay đổi.');
