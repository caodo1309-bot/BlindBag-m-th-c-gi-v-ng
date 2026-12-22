// Nội dung chữ của Trang chủ, tách khỏi giao diện để dễ sửa câu chữ.
// FAQ dùng chung cho phần Hỏi đáp hiển thị VÀ JSON-LD FAQPage sinh lúc build (scripts/prerender.mjs),
// nên hai nơi luôn khớp nhau từng chữ.

export const NAV_LINKS = [
  ['cach-hoat-dong', 'Cách hoạt động'],
  ['danh-cho-cua-hang', 'Dành cho cửa hàng'],
  ['tac-dong', 'Tác động'],
  ['cau-hoi', 'Câu hỏi thường gặp'],
];

/** 3 bước cho khách hàng. */
export const STEPS = [
  {
    title: 'Khám phá túi gần bạn',
    text: 'Bật "Gần tôi" theo GPS hoặc chọn tỉnh, thành phố. Lọc theo danh mục và khung giờ nhận, xem rõ giá gốc, giá giờ vàng và số túi còn lại.',
  },
  {
    title: 'Đặt giữ chỗ & thanh toán',
    text: 'Trả trước bằng Ví BlindBag (nạp qua VietQR từ mọi app ngân hàng), quét VietQR hoặc MoMo. Suất của bạn được giữ ngay, không giữ chỗ ảo.',
  },
  {
    title: 'Nhận túi đúng khung giờ',
    text: 'Ghé quầy, đọc mã đơn và nhận túi. App nhắc trước 15 phút. Sau đó chấm 4 tiêu chí: giá trị, chất lượng, số lượng, thái độ nhân viên.',
  },
];

/** Danh mục hiển thị trên Trang chủ (id khớp CATEGORIES trong ứng dụng). */
export const FEATURED_CATEGORIES = [
  { id: 'bakery', label: 'Bánh ngọt', hint: 'Bánh mì, bánh kem, croissant cuối ngày' },
  { id: 'meal', label: 'Cơm & Món Việt', hint: 'Cơm phần, bún, xôi, món kho, món xào' },
  { id: 'drink', label: 'Cà phê & Đồ uống', hint: 'Kèm bánh ngọt, bánh mặn của quán' },
  { id: 'fresh', label: 'Rau củ & Trái cây', hint: 'Hàng đẹp vị ngon, chỉ kém hình thức' },
  { id: 'grocery', label: 'Đồ tươi sống siêu thị', hint: 'Thịt, cá, sữa chua cận hạn dùng' },
  { id: 'mixed', label: 'Tổng hợp', hint: 'Mỗi thứ một ít từ cửa hàng tiện lợi' },
];

/**
 * Thẻ túi MINH HỌA cho mục "Túi giờ vàng mẫu" — ghi rõ là ví dụ, không phải túi đang bán.
 * Giá nằm trong mức giảm 40–60% mà form tạo túi của MyStore gợi ý cho cửa hàng.
 */
export const SAMPLE_BAGS = [
  { category: 'bakery', name: 'Túi bánh cuối ngày', store: 'Tiệm bánh', original: 120000, price: 49000, window: '19:30 – 21:00', items: '3–5 bánh ngọt, bánh mặn' },
  { category: 'meal', name: 'Túi cơm phần', store: 'Quán cơm', original: 90000, price: 39000, window: '20:00 – 21:00', items: '2 phần cơm kèm món mặn' },
  { category: 'grocery', name: 'Túi đồ tươi', store: 'Siêu thị', original: 180000, price: 79000, window: '20:30 – 22:00', items: 'Thịt, cá, rau cận hạn dùng' },
];

/** Lợi ích theo từng loại đối tác. */
export const PARTNER_SEGMENTS = [
  {
    id: 'bakery',
    label: 'Tiệm bánh',
    headline: 'Bánh còn dư sau 19h thành doanh thu, không phải đổ bỏ',
    points: ['Gom bánh ngọt, bánh mặn còn lại thành túi bất ngờ, không cần chụp từng món.', 'Bật "Lặp lại mỗi ngày": số túi tự mở lại mỗi sáng.', 'Khách mới ghé quầy, quay lại mua giá thường vào hôm sau.'],
  },
  {
    id: 'cafe',
    label: 'Quán cà phê',
    headline: 'Bán nốt bánh trưng bày và nguyên liệu pha chế cận ngày',
    points: ['Túi kèm bánh và đồ uống đóng chai, nhận trong khung giờ vắng khách.', 'Báo hết hàng một chạm: đơn tự hủy, khách được hoàn tiền vào Ví.', 'Xem trước số tiền thực nhận cho mỗi túi ngay khi đặt giá.'],
  },
  {
    id: 'grocery',
    label: 'Siêu thị & cửa hàng tiện lợi',
    headline: 'Hàng cận date bán hết trước giờ đóng cửa, có số liệu đối soát',
    points: ['Tạo túi theo quầy: tươi sống, rau củ, bánh sữa; nhân bản nhanh nhiều mức giá.', 'Một tài khoản quản lý nhiều điểm bán trên 34 tỉnh, thành phố.', 'Báo cáo túi đã bán và lượng thực phẩm giải cứu cho mục tiêu ESG.'],
  },
];

/** 4 lợi ích chung của MyStore. */
export const PARTNER_FEATURES = [
  ['Lên túi trong 30 giây', 'Chọn danh mục, nhập giá gốc và giá giờ vàng, đặt số túi và khung giờ nhận. Gợi ý giảm 40–60% có sẵn.'],
  ['Ví đối soát minh bạch', 'Mỗi túi hiện rõ: khách trả, phí nền tảng, cửa hàng thực nhận. Tiền về Ví cửa hàng sau khi khách nhận túi.'],
  ['Không giữ chỗ ảo', 'Khách thanh toán trước. Hết hàng đột xuất thì báo một chạm, hệ thống tự hoàn tiền cho khách.'],
  ['Chọn mô hình hoa hồng', 'Theo % mỗi túi bán được, không phí cố định; hoặc gói chuỗi theo năm cho nhiều điểm bán. Liên hệ để nhận báo giá.'],
];

/** 3 điểm tạo niềm tin. */
export const TRUST_POINTS = [
  {
    id: 'refund',
    title: 'Quán hết suất? Hoàn tiền tự động',
    text: 'Nếu cửa hàng báo hết hàng sau khi bạn đã đặt, đơn được hủy và tiền về Ví BlindBag ngay, kèm thông báo. Bạn dùng số dư cho lần đặt sau hoặc yêu cầu rút về ngân hàng.',
  },
  {
    id: 'pickup',
    title: 'Nhận tại quầy 0đ phí ship',
    text: 'BlindBag không thu phí giao hàng: bạn tự ghé quầy trong khung giờ nhận. Bận việc thì bấm "Nhờ shipper lấy hộ" để gửi mã đơn cho tài xế; phí ship bạn trả trực tiếp cho tài xế.',
  },
  {
    id: 'safety',
    title: 'Dị ứng & an toàn thực phẩm',
    text: 'Mỗi túi ghi nhóm món dự kiến và tag dị ứng (sữa, hạt, trứng, hải sản…). Cửa hàng chịu trách nhiệm về chất lượng và an toàn thực phẩm; hãy hỏi nhân viên tại quầy nếu bạn dị ứng nặng.',
  },
];

export const FAQ = [
  ['Túi giờ vàng có gì?', 'Là túi bất ngờ gồm món ngon còn dư cuối ngày của cửa hàng. Bạn biết trước cửa hàng, danh mục, nhóm món dự kiến, tag dị ứng, giá gốc và giá giờ vàng; món cụ thể thay đổi theo lượng còn lại mỗi ngày.'],
  ['Nếu quán hết suất thì sao?', 'Khi cửa hàng báo hết hàng sau khi bạn đã đặt, đơn tự chuyển sang "Đã hủy" và tiền được hoàn ngay vào Ví BlindBag, kèm thông báo. Bạn có thể dùng số dư cho lần đặt sau hoặc yêu cầu rút về tài khoản ngân hàng.'],
  ['Có cần thẻ tín dụng không?', 'Không. Bạn thanh toán bằng Ví BlindBag (nạp qua VietQR từ bất kỳ app ngân hàng nào), quét VietQR hoặc MoMo. BlindBag không nhận tiền mặt tại quầy để quán chuẩn bị đúng số túi.'],
  ['Có giao hàng không?', 'BlindBag là mô hình nhận tại quầy nên không có phí ship. Nếu không ghé được, bạn bấm "Nhờ shipper lấy hộ" trong đơn để gửi mã đơn cho tài xế Grab hoặc Ahamove; phí giao do bạn trả trực tiếp cho tài xế.'],
  ['Tôi bị dị ứng thì có ăn được không?', 'Mỗi túi có tag dị ứng và chế độ ăn (chứa sữa, chứa hạt, có thể có trứng, thuần chay, cay…). Vì món thay đổi theo ngày, cửa hàng chịu trách nhiệm về thông tin dị ứng và an toàn thực phẩm; nếu dị ứng nặng, hãy hỏi nhân viên trước khi nhận.'],
  ['Siêu thị, cửa hàng đăng ký thế nào?', 'Bấm "Đăng ký đối tác", điền tên cửa hàng, người liên hệ, số điện thoại và địa chỉ ở bất kỳ tỉnh, thành phố nào. Đội ngũ BlindBag gọi xác minh, sau đó bạn tạo túi và nhận tiền trong MyStore. Chuỗi nhiều điểm bán có thể chọn gói theo năm.'],
  ['Xóa tài khoản ra sao?', 'Trong ứng dụng, mở Tài khoản → Cài đặt tài khoản & Bảo mật → Xóa vĩnh viễn tài khoản. Hệ thống nhắc bạn dùng hoặc rút hết số dư Ví trước, rồi xóa thông tin đăng nhập, lịch sử đơn gắn với bạn và mã thiết bị nhận thông báo.'],
];
