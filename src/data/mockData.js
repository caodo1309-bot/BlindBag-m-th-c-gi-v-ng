import { simTime } from '../utils/timeAndFormat.js';
import { buildWalletForOrders } from '../store/walletLedger.js';

// Dữ liệu mẫu phục vụ kiểm thử giao diện: tên quán, địa chỉ, giá và đơn hàng đều là giả lập.

export const CATEGORIES = [
  { id: 'all', label: 'Tất cả' },
  { id: 'bakery', label: 'Bánh ngọt & Tiệm bánh' },
  { id: 'drink', label: 'Cà phê & Đồ uống' },
  { id: 'meal', label: 'Cơm & Món Việt' },
  { id: 'fresh', label: 'Trái cây & Rau củ' },
  { id: 'grocery', label: 'Đồ tươi sống siêu thị' },
  { id: 'mixed', label: 'Tổng hợp' },
];
export const CATEGORY_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
/** Danh mục túi hợp lệ (khớp CHECK bags.category trong supabase/merchant_bags_upgrade.sql). */
export const BAG_CATEGORY_IDS = CATEGORIES.filter((c) => c.id !== 'all').map((c) => c.id);

/**
 * Tag dị ứng / chế độ ăn chọn nhanh trong form tạo túi (khớp CHECK bags.allergen_tags trong SQL).
 * `diet: true` là tag chế độ ăn (hiển thị màu xanh), còn lại là cảnh báo dị ứng.
 */
export const ALLERGEN_TAGS = [
  { id: 'dairy', label: 'Chứa sữa' },
  { id: 'nuts', label: 'Chứa hạt' },
  { id: 'egg', label: 'Có thể có trứng' },
  { id: 'gluten', label: 'Chứa gluten' },
  { id: 'seafood', label: 'Hải sản' },
  { id: 'soy', label: 'Đậu nành' },
  { id: 'pork', label: 'Có thịt heo' },
  { id: 'caffeine', label: 'Có caffeine' },
  { id: 'spicy', label: 'Cay', diet: true },
  { id: 'vegan', label: 'Thuần chay', diet: true },
];
export const ALLERGEN_LABEL = Object.fromEntries(ALLERGEN_TAGS.map((t) => [t.id, t.label]));

export const STATUS_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'available', label: 'Còn túi' },
  { id: 'upcoming', label: 'Sắp mở bán' },
];

/**
 * Vị trí mặc định để tính khoảng cách khi người dùng từ chối GPS, trình duyệt không hỗ trợ
 * hoặc chưa lấy được vị trí: trung tâm Quận 1 (khu Nhà hát Thành phố – đường Đồng Khởi).
 */
export const DEFAULT_LOCATION = { lat: 10.7769, lng: 106.7032, label: 'Trung tâm Quận 1' };

export const PAYMENTS = [
  { id: 'momo', label: 'MoMo' },
  { id: 'zalopay', label: 'ZaloPay' },
  { id: 'vietqr', label: 'VietQR' },
  { id: 'card', label: 'Thẻ ngân hàng' },
];
/** Phương thức thanh toán khi đặt túi (các phương thức cũ ở trên chỉ còn dùng để hiển thị đơn cũ). */
export const CHECKOUT_PAYMENTS = [
  { id: 'wallet', label: 'Số dư Ví BlindBag' },
  { id: 'momo', label: 'Ví MoMo' },
  { id: 'vietqr', label: 'Chuyển khoản trực tiếp VietQR' },
];
export const PAYMENT_LABEL = { ...Object.fromEntries(PAYMENTS.map((p) => [p.id, p.label])), wallet: 'Ví BlindBag' };

export const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export const WEEKDAY_FULL = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];

export const COMMISSION_RATES = [
  { rate: 0, label: 'Ra mắt 0%' },
  { rate: 15, label: 'Tăng trưởng 15%' },
  { rate: 25, label: 'Ổn định 25%' },
];

/** Hệ số ước tính minh họa: kg CO2e tránh được cho mỗi túi thực phẩm không bị bỏ đi. */
export const CO2_PER_BAG_KG = 2.5;

// ---------- Đánh giá ----------
export const REVIEW_CRITERIA = [
  { id: 'value', label: 'Giá trị xứng đáng', hint: 'Mức độ hời so với số tiền bỏ ra' },
  { id: 'quality', label: 'Chất lượng đồ ăn', hint: 'Độ tươi ngon, an toàn và tình trạng thực phẩm' },
  { id: 'quantity', label: 'Số lượng đầy đặn', hint: 'Lượng món, phần ăn bên trong túi' },
  { id: 'staff', label: 'Thái độ nhân viên', hint: 'Sự hỗ trợ và tốc độ giao túi tại quầy' },
];
export const REVIEW_TAGS = [
  'Nhiều món hơn dự kiến', 'Bánh còn mới', 'Giao nhanh gọn', 'Đóng gói cẩn thận',
  'Đồ ăn còn nóng', 'Cần báo rõ hơn về món', 'Ít món hơn mô tả', 'Phải chờ lâu',
];
export const SCORE_WORDS = ['', 'Rất tệ', 'Chưa ổn', 'Tạm được', 'Tốt', 'Tuyệt vời'];

/**
 * Điểm nền của quán (lượt đánh giá mẫu trước khi có đánh giá từ app), chia theo 4 tiêu chí.
 * Độ lệch giữa các tiêu chí có tổng bằng 0 nên trung bình 4 tiêu chí đúng bằng `avg`.
 */
function baseRating(avg, count) {
  const off = { value: 0.1, quality: 0, quantity: -0.2, staff: 0.1 };
  const criteria = Object.fromEntries(Object.entries(off).map(([k, d]) => [k, Math.min(5, Math.round((avg + d) * 10) / 10)]));
  return { count, criteria };
}

// ---------- Khung giờ nhận túi ----------
/** Các mốc lọc phổ biến. Một suất khớp khi khung nhận của nó giao với mốc (xem matchesWindow trong utils/timeAndFormat.js). */
export const PICKUP_WINDOWS = [
  { id: 'all', label: 'Tất cả khung giờ' },
  { id: 'afternoon', label: 'Sớm / Chiều muộn (16:00 – 18:00)', short: 'Chiều muộn', from: '16:00', to: '18:00' },
  { id: 'evening', label: 'Giờ tan tầm / Tối sớm (18:00 – 20:00)', short: 'Tan tầm / Tối sớm', from: '18:00', to: '20:00' },
  { id: 'late', label: 'Cuối ngày (20:00 – 22:00)', short: 'Cuối ngày', from: '20:00', to: '22:00' },
];

/**
 * Cửa hàng mẫu trên nhiều tỉnh/thành. `lat`/`lng` là tọa độ thực tế (WGS84) của tuyến đường/khu vực ghi trong `address`,
 * `provinceCode` theo src/data/vietnamLocations.js, `district` là khu vực quen gọi (quận/huyện cũ),
 * dùng để: tính khoảng cách đường chim bay (Haversine, không gọi API), đặt ghim trên bản đồ,
 * và tạo link chỉ đường Google Maps miễn phí. Tên quán là giả lập.
 * `phone` (không bắt buộc): số điện thoại MẪU để demo tính năng "Nhờ Shipper lấy hộ", không phải số thật của quán nào.
 */
export const STORES = {
  may: { name: 'Tiệm bánh Mây', provinceCode: '79', district: 'Quận 3', address: '48 Trần Quốc Thảo, Phường Võ Thị Sáu, Quận 3', phone: '0901 234 501', lat: 10.78207, lng: 106.68703, ratingBase: baseRating(4.8, 48) },
  goc: { name: 'Góc Croissant', provinceCode: '79', district: 'Quận 1', address: '12 Tôn Thất Thiệp, Phường Bến Nghé, Quận 1', phone: '0901 234 502', lat: 10.77452, lng: 106.70386, ratingBase: baseRating(4.7, 36) },
  san: { name: 'Cà phê Sân Thượng', provinceCode: '79', district: 'Bình Thạnh', address: 'Đường D2, Phường 25, Bình Thạnh', lat: 10.80655, lng: 106.71580, ratingBase: baseRating(4.6, 22) },
  batu: { name: 'Cơm nhà Bà Tư', provinceCode: '79', district: 'Gò Vấp', address: '210 Quang Trung, Phường 10, Gò Vấp', phone: '0901 234 504', lat: 10.83615, lng: 106.66172, ratingBase: baseRating(4.6, 31) },
  kaze: { name: 'Sushi Kaze', provinceCode: '79', district: 'Quận 1', address: '7 Thái Văn Lung, Phường Bến Nghé, Quận 1', phone: '0901 234 505', lat: 10.78012, lng: 106.70445, ratingBase: baseRating(4.9, 64) },
  vuon: { name: 'Vườn Xanh Organic', provinceCode: '79', district: 'Thủ Đức', address: '35 Đường số 6, Phường Linh Chiểu, Thủ Đức', lat: 10.85660, lng: 106.76210, ratingBase: baseRating(4.5, 15) },
  coba: { name: 'Bánh mì Cô Ba', provinceCode: '79', district: 'Quận 3', address: '160 Lý Chính Thắng, Phường Võ Thị Sáu, Quận 3', phone: '0901 234 507', lat: 10.78618, lng: 106.68462, ratingBase: baseRating(4.6, 27) },
  moc: { name: 'Trà Mộc', provinceCode: '79', district: 'Gò Vấp', address: '88 Nguyễn Oanh, Phường 7, Gò Vấp', lat: 10.83460, lng: 106.67810, ratingBase: baseRating(4.4, 12) },
  hatde: { name: 'Lò bánh Hạt Dẻ', provinceCode: '79', district: 'Bình Thạnh', address: '21 Nguyễn Gia Trí, Phường 25, Bình Thạnh', phone: '0901 234 509', lat: 10.80410, lng: 106.71620, ratingBase: baseRating(4.8, 40) },
  phoco: { name: 'Tiệm bánh Phố Cổ', provinceCode: '01', district: 'Hoàn Kiếm', address: '25 Hàng Bài, Phường Hoàn Kiếm', phone: '0901 234 511', lat: 21.02225, lng: 105.85260, ratingBase: baseRating(4.7, 21) },
  hanthi: { name: 'Bếp Hàn Thị', provinceCode: '48', district: 'Hải Châu', address: '120 Bạch Đằng, Phường Hải Châu', lat: 16.07170, lng: 108.22440, ratingBase: baseRating(4.6, 14) },
  chin: { name: 'Sạp trái cây Chín Mọng', provinceCode: '79', district: 'Phú Nhuận', address: 'Gian 52, chợ Phú Nhuận, Đường Thích Quảng Đức, Phường 3, Phú Nhuận', lat: 10.79949, lng: 106.68014, ratingBase: baseRating(4.5, 18) },
};

const BAGS = [
  { id: 'b13', storeId: 'phoco', category: 'bakery', name: 'Túi bánh mì & bánh ngọt phố cổ', description: 'Bánh mì que, bánh sừng trâu, bánh bông lan trứng muối còn lại trong ngày.', allergens: 'Gluten, trứng, sữa.', originalPrice: 140000, price: 45000, pickupFrom: '19:30', pickupTo: '21:30', qty: 3, openAt: null, soldToday: 2 },
  { id: 'b14', storeId: 'hanthi', category: 'meal', name: 'Túi cơm gà & món miền Trung', description: 'Hai phần cơm gà xé hoặc mì Quảng cùng rau, nước dùng đóng hộp riêng.', allergens: 'Có thể có tôm, đậu phộng, nước mắm.', originalPrice: 150000, price: 49000, pickupFrom: '19:00', pickupTo: '21:00', qty: 2, openAt: null, soldToday: 1 },
  { id: 'b1', storeId: 'may', category: 'bakery', name: 'Túi bánh ngọt cuối ngày', description: 'Khoảng 4–6 món: bánh su kem, bông lan, tart trứng, bánh mì ngọt còn lại trong ngày.', allergens: 'Có gluten, trứng, sữa; có thể lẫn hạt.', originalPrice: 150000, price: 49000, pickupFrom: '19:30', pickupTo: '21:00', qty: 4, openAt: null, soldToday: 6 },
  { id: 'b11', storeId: 'may', category: 'bakery', name: 'Túi bánh mì & bánh mặn', description: 'Bánh mì nguyên cám, bánh mì bơ tỏi, pateso hoặc bánh sừng bò mặn.', allergens: 'Gluten, trứng, sữa, thịt heo.', originalPrice: 120000, price: 39000, pickupFrom: '19:30', pickupTo: '21:00', qty: 2, openAt: null, soldToday: 3 },
  { id: 'b12', storeId: 'may', category: 'bakery', name: 'Túi bánh kem lát', description: 'Bánh kem lát, mousse trái cây, tiramisu cắt miếng.', allergens: 'Sữa, trứng, gluten; tiramisu có thể có rượu rum.', originalPrice: 180000, price: 59000, pickupFrom: '20:30', pickupTo: '21:30', qty: 3, openAt: '20:00', soldToday: 0 },
  { id: 'b2', storeId: 'goc', category: 'bakery', name: 'Túi croissant & bánh bơ Pháp', description: 'Croissant bơ, pain au chocolat, bánh quế hạnh nhân.', allergens: 'Gluten, bơ sữa, trứng, hạnh nhân.', originalPrice: 180000, price: 59000, pickupFrom: '20:00', pickupTo: '21:30', qty: 2, openAt: null, soldToday: 4 },
  { id: 'b3', storeId: 'san', category: 'drink', name: 'Túi cà phê & bánh ăn kèm', description: 'Một chai cold brew 250 ml cùng 1–2 bánh ngọt hoặc bánh quy.', allergens: 'Có caffeine, sữa, gluten.', originalPrice: 120000, price: 39000, pickupFrom: '18:30', pickupTo: '20:00', qty: 0, openAt: null, soldToday: 8 },
  { id: 'b4', storeId: 'batu', category: 'meal', name: 'Túi cơm nhà buổi tối', description: 'Hai phần cơm trắng cùng 2–3 món mặn và rau trong ngày, ví dụ cá kho, thịt rim, canh chua.', allergens: 'Có thể có cá, tôm, nước mắm, đậu phộng.', originalPrice: 140000, price: 45000, pickupFrom: '19:30', pickupTo: '21:30', qty: 3, openAt: null, soldToday: 2 },
  { id: 'b5', storeId: 'kaze', category: 'meal', name: 'Túi sushi & cơm cuộn', description: 'Hộp 16–20 miếng sushi, maki và cơm cuộn còn dư trong ngày.', allergens: 'Cá sống, hải sản, mè, đậu nành; nên dùng trong 2 giờ.', originalPrice: 300000, price: 99000, pickupFrom: '21:00', pickupTo: '22:00', qty: 5, openAt: '19:30', soldToday: 0 },
  { id: 'b6', storeId: 'vuon', category: 'fresh', name: 'Túi rau củ & trái cây', description: 'Khoảng 2–3 kg rau lá, củ quả và trái cây hơi xấu mã nhưng còn tươi.', allergens: 'Không có chất gây dị ứng phổ biến; rửa kỹ trước khi dùng.', originalPrice: 160000, price: 49000, pickupFrom: '17:30', pickupTo: '19:00', qty: 6, openAt: null, soldToday: 1 },
  { id: 'b7', storeId: 'coba', category: 'meal', name: 'Túi bánh mì & xôi', description: 'Hai ổ bánh mì thịt hoặc chả cùng một phần xôi mặn.', allergens: 'Gluten, thịt heo, trứng, có thể có đậu phộng.', originalPrice: 90000, price: 29000, pickupFrom: '19:30', pickupTo: '20:30', qty: 1, openAt: null, soldToday: 9 },
  { id: 'b8', storeId: 'moc', category: 'drink', name: 'Túi trà & bánh flan', description: 'Hai ly trà trái cây pha sẵn và hai hũ bánh flan.', allergens: 'Sữa, trứng, caffeine.', originalPrice: 100000, price: 35000, pickupFrom: '21:00', pickupTo: '22:00', qty: 4, openAt: '20:00', soldToday: 0 },
  { id: 'b9', storeId: 'hatde', category: 'bakery', name: 'Túi bánh mì thủ công', description: 'Bánh mì sourdough, bánh mì đen, cookie hạt dẻ.', allergens: 'Gluten, hạt dẻ, óc chó, sữa.', originalPrice: 200000, price: 65000, pickupFrom: '19:30', pickupTo: '21:30', qty: 0, openAt: null, soldToday: 5 },
  { id: 'b10', storeId: 'chin', category: 'fresh', name: 'Túi trái cây chín', description: 'Khoảng 1,5 kg xoài, chuối, thanh long chín tới, nên ăn trong 1–2 ngày.', allergens: 'Không có chất gây dị ứng phổ biến.', originalPrice: 130000, price: 39000, pickupFrom: '16:30', pickupTo: '18:00', qty: 2, openAt: null, soldToday: 4 },
];

/** Đoán nhanh tag dị ứng từ ghi chú chữ của túi cũ (chỉ để nâng cấp dữ liệu mẫu / dữ liệu đã lưu). */
const TAG_HINTS = [
  ['dairy', /sữa|bơ|kem|phô mai/i], ['nuts', /hạt|hạnh nhân|óc chó|đậu phộng/i], ['egg', /trứng/i], ['gluten', /gluten/i],
  ['seafood', /cá|tôm|hải sản/i], ['soy', /đậu nành/i], ['pork', /thịt heo/i], ['caffeine', /caffeine/i],
];
export const guessAllergenTags = (text = '') => TAG_HINTS.filter(([, re]) => re.test(text)).map(([id]) => id);

/**
 * Bổ sung các trường của form "Túi giờ vàng" cho túi chưa có (dữ liệu mẫu, bản lưu cũ):
 * ảnh (null = minh họa theo danh mục), tag dị ứng, đang mở bán, lặp lại mỗi ngày + số túi mặc định mỗi ngày.
 */
export const withBagDefaults = (b) => ({
  image: null,
  allergenTags: guessAllergenTags(b.allergens),
  isActive: true,
  isRecurring: true,
  dailyQty: Math.max(1, (b.qty ?? 0) + (b.soldToday ?? 0)),
  ...b,
});

// Đơn lưu ảnh chụp khung giờ nhận tại thời điểm đặt (pickupFrom/pickupTo) và chi tiết hoàn tiền (refund).
const ORDERS = [
  { id: 'BB-1042', bagId: 'b11', storeId: 'may', qty: 1, unitPrice: 39000, originalPrice: 120000, payment: 'momo', status: 'pending', placedAt: 'Hôm nay, 18:20', pickupFrom: '19:30', pickupTo: '21:00' },
  {
    id: 'BB-1041', bagId: 'b4', storeId: 'batu', qty: 1, unitPrice: 45000, originalPrice: 140000, payment: 'zalopay', status: 'refunded',
    placedAt: 'Thứ Năm, 18:55', pickupFrom: '19:30', pickupTo: '21:30', closedAt: 'Thứ Năm, 19:10',
    refund: { amount: 45000, method: 'zalopay', at: 'Thứ Năm, 19:10', reason: 'Cửa hàng báo hết suất', today: false },
  },
  { id: 'BB-1040', bagId: 'b6', storeId: 'vuon', qty: 2, unitPrice: 49000, originalPrice: 160000, payment: 'vietqr', status: 'done', placedAt: 'Thứ Năm, 17:10', pickupFrom: '17:30', pickupTo: '19:00', closedAt: 'Thứ Năm, 18:05' },
  { id: 'BB-1039', bagId: 'b2', storeId: 'goc', qty: 1, unitPrice: 59000, originalPrice: 180000, payment: 'card', status: 'done', placedAt: 'Thứ Tư, 19:30', pickupFrom: '20:00', pickupTo: '21:30', closedAt: 'Thứ Tư, 21:05' },
  { id: 'BB-1038', bagId: 'b1', storeId: 'may', qty: 1, unitPrice: 49000, originalPrice: 150000, payment: 'momo', status: 'done', placedAt: 'Thứ Ba, 19:02', pickupFrom: '19:30', pickupTo: '21:00', closedAt: 'Thứ Ba, 20:12' },
];

/** Đánh giá mẫu, gắn theo mã đơn. Chỉ đơn "Đã hoàn tất" mới có đánh giá. */
const REVIEWS = {
  'BB-1039': {
    orderId: 'BB-1039', storeId: 'goc', bagId: 'b2',
    scores: { value: 5, quality: 4, quantity: 4, staff: 5 },
    tags: ['Bánh còn mới', 'Giao nhanh gọn'], note: '', createdAt: 'Thứ Tư, 21:20', updatedAt: 'Thứ Tư, 21:20',
  },
};

/** Cách nhận túi: khách tự đến quầy, hoặc nhờ tài xế (Grab/Ahamove…) do khách tự đặt và tự trả phí ship. */
export const PICKUP_METHOD_LABEL = { self: 'Tự đến nhận', shipper: 'Khách nhờ tài xế lấy hộ' };
export const ORDER_STATUS_LABEL = { pending: 'Đang chờ nhận', done: 'Đã hoàn tất', refunded: 'Đã hủy & hoàn tiền' };
export const REFUND_REASON = { soldOut: 'Cửa hàng báo hết suất', storeCancel: 'Cửa hàng hủy suất' };
/** Thời gian tiền về theo nguồn thanh toán — chỉ là mô phỏng. */
export const REFUND_ETA = { wallet: 'tiền về ví ngay lập tức', momo: 'tiền về ví ngay', zalopay: 'tiền về ví ngay', vietqr: 'về tài khoản trong 1–3 ngày làm việc', card: 'về thẻ trong 3–7 ngày làm việc' };

export function createSeedState() {
  const seed = {
    clock: 18 * 60 + 45, // phút hiện tại trong ngày (đồng bộ từ `time` mỗi khi sang phút mới)
    time: simTime(18 * 3600 + 45 * 60), // đồng hồ mô phỏng bắt đầu 18:45:00 và chạy theo thời gian thực
    ui: { view: 'landing', mode: 'customer', tab: 'explore', district: 'all', query: '', category: 'all', status: 'all', window: 'all', merchantStoreId: 'may', merchantTab: 'today' },
    commissionRate: 15,
    orderSeq: 1043,
    noticeSeq: 0,
    bags: BAGS.map((b) => withBagDefaults({ ...b, notify: false })),
    bagSeq: 100, // mã túi mới do quán tạo: s101, s102…
    businessDate: null, // ngày kinh doanh (YYYY-MM-DD theo giờ máy); sang ngày mới → túi "Lặp lại mỗi ngày" về số lượng mặc định
    orders: ORDERS.map((o) => ({ ...o })),
    reviews: structuredClone(REVIEWS),
    schedules: Object.fromEntries(
      Object.keys(STORES).map((id) => [id, { days: id === 'hatde' ? [1, 1, 1, 1, 1, 1, 0] : [1, 1, 1, 1, 1, 1, 1], openTime: '19:00' }]),
    ),
    unseenOrders: { may: 1 },
    storeEdits: {}, // chủ quán cập nhật địa chỉ / tỉnh-thành / tọa độ trong MyStore
    notices: [],
    // Trạng thái đơn đã được ghi nhận vào trung tâm thông báo, và các khóa thông báo đã phát (chống trùng).
    orderStatusLog: Object.fromEntries(ORDERS.map((o) => [o.id, o.status])),
    notifiedKeys: ORDERS.map((o) => `${o.id}:status:${o.status}`),
  };
  // Ví BlindBag: khách có sẵn 150.000đ nạp mẫu; đơn đang chờ → ký quỹ cho quán, đơn đã xong → đã đối soát.
  buildWalletForOrders(seed);
  return seed;
}
