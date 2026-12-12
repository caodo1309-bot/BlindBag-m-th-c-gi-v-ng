// Cấu hình đọc từ window.BLINDBAG_CONFIG ở đầu index.html (không có khi prerender lúc build).
export const readLandingConfig = () => (typeof window !== 'undefined' && window.BLINDBAG_CONFIG) || {};

// Nội dung Hỏi đáp: dùng chung cho phần FAQ hiển thị trên landing VÀ JSON-LD FAQPage
// (scripts/prerender.mjs sinh JSON-LD từ mảng này) nên hai nơi luôn khớp nhau từng chữ.
export const FAQ = [
  ['BlindBag là gì?', 'BlindBag – Ẩm thực giờ vàng là ứng dụng giúp bạn mua túi bất ngờ gồm món ngon còn dư cuối ngày từ tiệm bánh, quán cà phê và nhà hàng ở TP.HCM, với giá giờ vàng thấp hơn nhiều so với giá gốc.'],
  ['Trong túi bất ngờ có gì?', 'Quán ghi nhóm món dự kiến và lưu ý dị ứng, còn món cụ thể tùy lượng dư trong ngày. Đó là điều bất ngờ của túi.'],
  ['BlindBag có giao hàng không?', 'Không. Bạn đến quầy trong khung giờ nhận túi, đọc mã đơn cho nhân viên và xác nhận đã nhận trong ứng dụng. Ứng dụng nhắc bạn khi chỉ còn 15 phút.'],
  ['Nếu quán hết suất sau khi tôi đã đặt thì sao?', 'Đơn được chuyển sang Đã hủy và hoàn tiền về đúng nguồn bạn đã thanh toán, kèm thông báo trong ứng dụng.'],
  ['Vì sao phải thanh toán trước?', 'Thanh toán trước qua ví điện tử, VietQR hoặc thẻ ngân hàng giúp quán chuẩn bị đúng số túi và tránh giữ chỗ ảo, nên BlindBag không nhận tiền mặt khi lấy túi.'],
  ['Cửa hàng tham gia BlindBag như thế nào?', 'Cửa hàng đăng ký, tạo suất túi trong MyStore, đặt khung giờ nhận và lịch bán theo ngày. Mô hình hoa hồng dự kiến tăng dần theo giai đoạn: 0% khi ra mắt, sau đó 15% và 25%.'],
];

/** 4 bước sử dụng hiển thị ở mục "Cách hoạt động". */
export const STEPS = [
  ['Khám phá túi quanh bạn', 'Lọc theo quận, loại món và khung giờ nhận: chiều muộn, tan tầm hay cuối ngày.'],
  ['Đặt giữ chỗ, trả trước', 'Chọn số túi, thanh toán qua MoMo, ZaloPay, VietQR hoặc thẻ ngân hàng. Không giữ chỗ ảo.'],
  ['Nhận tại quầy đúng giờ', 'Đọc mã đơn, vuốt xác nhận đã nhận. App nhắc khi chỉ còn 15 phút.'],
  ['Đánh giá và xem tác động', 'Chấm 4 tiêu chí, xem số tiền tiết kiệm và lượng thực phẩm bạn đã giải cứu.'],
];
