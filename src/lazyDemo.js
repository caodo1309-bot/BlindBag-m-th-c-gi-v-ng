// Tải trễ (code splitting) phần Demo App: khách vào Trang giới thiệu chỉ tải code landing.
// Các chunk Demo được tải khi:
//   1) người dùng sắp bấm (rê chuột / chạm / focus vào nút "Mở Demo…") → preloadDemo()
//   2) trình duyệt rảnh sau khi landing hiển thị xong (trừ khi bật Tiết kiệm dữ liệu / mạng 2G)
//   3) mở thẳng #app… → React.lazy tải ngay, trong lúc chờ hiện khung "Đang mở Demo…"
import { lazy } from 'react';

const loaders = {
  navbar: () => import('./components/common/Navbar.jsx'),
  footer: () => import('./components/common/Footer.jsx'),
  timeLab: () => import('./components/common/TimeLab.jsx'),
  consumer: () => import('./components/consumer/ConsumerApp.jsx'),
  merchant: () => import('./components/merchant/MerchantApp.jsx'),
};

export const LazyNavbar = lazy(loaders.navbar);
export const LazyFooter = lazy(loaders.footer);
export const LazyTimeLab = lazy(loaders.timeLab);
export const LazyConsumerApp = lazy(loaders.consumer);
export const LazyMerchantApp = lazy(loaders.merchant);

let started = false;
/** Tải trước toàn bộ chunk Demo (gọi nhiều lần cũng chỉ tải một lần; lỗi mạng thì lần sau thử lại). */
export function preloadDemo() {
  if (started) return;
  started = true;
  Promise.all(Object.values(loaders).map((load) => load())).catch(() => {
    started = false;
  });
}

/** Tải trước khi trình duyệt rảnh, tôn trọng chế độ Tiết kiệm dữ liệu và mạng chậm. */
export function preloadDemoWhenIdle(delayMs = 2500) {
  if (typeof window === 'undefined') return () => {};
  const conn = navigator.connection;
  if (conn?.saveData || /(^|-)2g$/.test(conn?.effectiveType ?? '')) return () => {};
  const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 1));
  let idleId;
  const timer = setTimeout(() => {
    idleId = idle(preloadDemo, { timeout: 4000 });
  }, delayMs);
  return () => {
    clearTimeout(timer);
    if (idleId && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
  };
}
