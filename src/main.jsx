import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { BlindBagProvider } from './hooks/useBlindBagStore.js';
import { ClockProvider } from './hooks/useClock.js';
import { initNativeShell } from './utils/platform.js';
import './styles/fonts.css';
import './index.css';

// Sau một lần deploy mới, tab đang mở có thể còn trỏ tới chunk cũ đã bị dọn → tải lại trang MỘT lần
// để lấy index.html mới (dữ liệu demo nằm trong localStorage nên không mất).
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'blindbag_chunk_reload';
  if (sessionStorage.getItem(KEY)) return; // đã thử rồi: để lỗi hiện ra thay vì lặp vô hạn
  sessionStorage.setItem(KEY, '1');
  event.preventDefault();
  window.location.reload();
});
window.addEventListener('load', () => setTimeout(() => sessionStorage.removeItem('blindbag_chunk_reload'), 10000));

// App Android/iOS: thanh trạng thái theo màu thương hiệu + ẩn màn hình chờ (no-op trên web).
initNativeShell();

// #root đã có sẵn HTML landing dựng lúc build (SEO); createRoot thay nó bằng bản tương tác.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BlindBagProvider>
      <ClockProvider>
        <App />
      </ClockProvider>
    </BlindBagProvider>
  </StrictMode>,
);
