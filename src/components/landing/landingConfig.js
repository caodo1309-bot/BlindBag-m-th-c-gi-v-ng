// Cấu hình đọc từ window.BLINDBAG_CONFIG ở đầu index.html (không có khi prerender lúc build).
// Chấp nhận tên cũ demoUrl / demoNewTab để không làm hỏng cấu hình đã triển khai.
export const readLandingConfig = () => {
  const c = (typeof window !== 'undefined' && window.BLINDBAG_CONFIG) || {};
  return { appUrl: c.appUrl ?? c.demoUrl ?? '', modeParam: c.modeParam ?? 'hash', appNewTab: c.appNewTab ?? c.demoNewTab ?? false };
};
