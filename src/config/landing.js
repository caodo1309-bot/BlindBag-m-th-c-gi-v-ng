// Cấu hình Trang chủ (landing). Giá trị mặc định ở đây; ghi đè KHÔNG cần build lại bằng
// window.BLINDBAG_CONFIG.landing trong index.html (xem chú thích ở đó).
//
// Nguyên tắc: không hiển thị con số tự bịa. Chỉ số nào để null → thẻ đó hiện một cam kết sản phẩm
// có thật (vd: 34 tỉnh, thành phố mở đăng ký) thay cho con số.

export const LANDING_DEFAULTS = Object.freeze({
  /** Link cửa hàng ứng dụng. Để trống → nút hiện "Sắp ra mắt" (không dẫn tới link giả). */
  appStoreUrl: '',
  playStoreUrl: '',
  /** Đăng nhập ở trang riêng (nếu có). Để trống → mở thẳng ứng dụng web. */
  loginUrl: '',
  supportEmail: '',
  partnerEmail: '',
  partnerPhone: '',
  /** Số liệu tác động thật, cập nhật định kỳ. null = chưa công bố. */
  metrics: {
    bagsRescued: null,     // tổng số túi đã được nhận
    partnerStores: null,   // số cửa hàng & siêu thị đang hoạt động
    avgSavingPct: null,    // mức tiết kiệm trung bình so với giá gốc (%)
    co2PerBagKg: 2.5,      // hệ số ước tính CO₂e tránh được cho mỗi túi
    asOf: '',              // ngày chốt số liệu, vd '20/12/2026'
  },
});

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const url = (v) => (/^https:\/\/[^\s"'<>]+$/i.test(str(v)) ? str(v) : '');
const email = (v) => (/^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,}$/i.test(str(v)) ? str(v).toLowerCase() : '');

/** Đọc cấu hình từ window.BLINDBAG_CONFIG.landing (an toàn khi prerender: không có window → mặc định). */
export const readLandingSettings = () => normalizeLandingSettings(typeof window !== 'undefined' ? window.BLINDBAG_CONFIG?.landing : null);

/** Kiểm tra kiểu từng giá trị cấu hình; giá trị sai bị bỏ qua (dùng mặc định). */
export function normalizeLandingSettings(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const m = { ...LANDING_DEFAULTS.metrics, ...(raw.metrics || {}) };
  return {
    appStoreUrl: url(raw.appStoreUrl),
    playStoreUrl: url(raw.playStoreUrl),
    loginUrl: url(raw.loginUrl),
    supportEmail: email(raw.supportEmail),
    partnerEmail: email(raw.partnerEmail),
    partnerPhone: str(raw.partnerPhone).replace(/[^\d +]/g, '').slice(0, 16),
    metrics: {
      bagsRescued: num(m.bagsRescued),
      partnerStores: num(m.partnerStores),
      avgSavingPct: num(m.avgSavingPct) !== null && m.avgSavingPct <= 95 ? m.avgSavingPct : null,
      co2PerBagKg: num(m.co2PerBagKg) && m.co2PerBagKg <= 20 ? m.co2PerBagKg : LANDING_DEFAULTS.metrics.co2PerBagKg,
      asOf: str(m.asOf).slice(0, 40),
    },
  };
}

const nf = new Intl.NumberFormat('vi-VN');
const nf1 = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
export const formatCount = (n) => nf.format(Math.round(n));

/** Tổng CO₂e ước tính: < 1.000 kg hiện kg, từ 1 tấn trở lên hiện tấn. */
export function formatCo2(kg) {
  return kg >= 1000 ? `${nf1.format(kg / 1000)} tấn` : `${nf.format(Math.round(kg))} kg`;
}
export const formatDecimal = (n) => nf1.format(n);
