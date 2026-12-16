import type { CapacitorConfig } from '@capacitor/cli';

// Cấu hình đóng gói BlindBag thành ứng dụng Android (.aab) / iOS (.ipa).
// Web build (`npm run build`) ra thư mục dist → `npx cap sync` chép vào dự án native.
const config: CapacitorConfig = {
  appId: 'vn.blindbag.app',
  appName: 'BlindBag',
  webDir: 'dist',
  // Trang được phục vụ dưới https://localhost (Android) / capacitor://localhost (iOS):
  // Geolocation, Service Worker, localStorage hoạt động như trên web an toàn.
  server: { androidScheme: 'https' },
  backgroundColor: '#0F5132',
  ios: { contentInset: 'never' },
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#0F5132', // xanh rêu đậm thương hiệu
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashFullScreen: true,
      splashImmersive: false,
    },
    StatusBar: {
      style: 'DARK', // chữ trắng trên nền tối
      backgroundColor: '#134E4A',
      overlaysWebView: false,
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
