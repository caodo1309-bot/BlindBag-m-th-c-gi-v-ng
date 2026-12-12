import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Cấu hình build production cho BlindBag – Ẩm thực giờ vàng.
 *
 * BASE_PATH (biến môi trường, mặc định "/"):
 *   "/"            → deploy ở gốc tên miền (Vercel, Netlify, Nginx). Bắt buộc khi bật SPA fallback,
 *                    để /duong-dan/bat-ky vẫn tải đúng /assets/... (đường dẫn tuyệt đối).
 *   "/ten-repo/"   → GitHub Pages dạng thư mục con.
 *   "./"           → bản chạy được ở mọi thư mục (xem thử từ file, artifact) — không dùng kèm SPA fallback.
 */
const VENDOR_CHUNKS = {
  'vendor-react': ['/node_modules/react/', '/node_modules/react-dom/', '/node_modules/scheduler/'],
  'vendor-icons': ['/node_modules/lucide-react/'],
};

export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],

  // Chỉ khi build production: bỏ `debugger` và các lệnh console.log/info/debug (giữ console.warn/error để còn theo dõi lỗi).
  esbuild: mode === 'production' ? { drop: ['debugger'], pure: ['console.log', 'console.info', 'console.debug'], legalComments: 'none' } : {},

  build: {
    outDir: 'dist',
    target: 'es2020',
    minify: 'esbuild',
    cssMinify: true,
    cssCodeSplit: true, // CSS của chunk tải trễ (nếu có) tách riêng, không chặn trang đầu
    sourcemap: false,
    assetsInlineLimit: 4096, // ảnh/icon < 4 KB nhúng thẳng; font luôn là file riêng (cache dài hạn)
    reportCompressedSize: true,
    chunkSizeWarningLimit: 250,
    rollupOptions: {
      output: {
        // Thư viện ít thay đổi tách chunk riêng: deploy code app mới, trình duyệt vẫn dùng lại cache của vendor.
        manualChunks(id) {
          const path = id.replace(/\\/g, '/');
          for (const [chunk, dirs] of Object.entries(VENDOR_CHUNKS)) {
            if (dirs.some((d) => path.includes(d))) return chunk;
          }
          return undefined;
        },
        // Tên file có hash nội dung → an toàn để cache 1 năm (immutable).
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
}));
