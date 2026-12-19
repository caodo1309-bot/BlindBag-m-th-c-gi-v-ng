// Danh mục địa bàn Việt Nam gọn nhẹ cho bộ chọn khu vực và form đăng ký cửa hàng.
//
// TỈNH / THÀNH: 34 đơn vị cấp tỉnh theo sắp xếp hành chính có hiệu lực từ 01/07/2025
// (Nghị quyết 202/2025/QH15): 6 thành phố trực thuộc trung ương + 28 tỉnh. `code` dùng mã số của tỉnh giữ tên
// sau sáp nhập — đối chiếu lại với danh mục mã hành chính chính thức trước khi nhập dữ liệu thật.
// `center` là tọa độ gần đúng của trung tâm hành chính, chỉ dùng để căn bản đồ / tính khoảng cách khi chưa có GPS.
//
// QUẬN / HUYỆN / THỊ XÃ: từ 01/07/2025 chính quyền địa phương còn 2 cấp (tỉnh → phường/xã), không còn cấp huyện.
// Danh sách `areas` dưới đây là các KHU VỰC quen gọi (tên quận/huyện/thành phố cũ) mà người dùng và tài xế
// vẫn dùng để định hướng; cửa hàng có thể bỏ trống. Phường/xã nhập tự do (địa chỉ mới sau sắp xếp).
//
// Mở rộng: thêm khu vực vào `areas` của tỉnh tương ứng; không cần sửa code ở nơi khác.

/** @typedef {{ code: string, name: string, short: string, type: 'city'|'province', center: [number, number], areas: string[], merged?: string }} Province */

/** @type {Province[]} */
export const PROVINCES = [
  // ---- 6 thành phố trực thuộc trung ương ----
  { code: '01', name: 'Thành phố Hà Nội', short: 'Hà Nội', type: 'city', center: [21.0285, 105.8542],
    areas: ['Hoàn Kiếm', 'Ba Đình', 'Đống Đa', 'Hai Bà Trưng', 'Cầu Giấy', 'Tây Hồ', 'Thanh Xuân', 'Hoàng Mai', 'Long Biên', 'Nam Từ Liêm', 'Bắc Từ Liêm', 'Hà Đông', 'Gia Lâm', 'Đông Anh', 'Sơn Tây'] },
  { code: '79', name: 'Thành phố Hồ Chí Minh', short: 'TP. Hồ Chí Minh', type: 'city', center: [10.7769, 106.7009], merged: 'Bình Dương, Bà Rịa – Vũng Tàu',
    areas: ['Quận 1', 'Quận 3', 'Quận 4', 'Quận 5', 'Quận 6', 'Quận 7', 'Quận 8', 'Quận 10', 'Quận 11', 'Quận 12', 'Bình Thạnh', 'Phú Nhuận', 'Gò Vấp', 'Tân Bình', 'Tân Phú', 'Bình Tân', 'Thủ Đức', 'Bình Chánh', 'Nhà Bè', 'Hóc Môn', 'Củ Chi', 'Cần Giờ', 'Thủ Dầu Một', 'Dĩ An', 'Thuận An', 'Vũng Tàu', 'Bà Rịa'] },
  { code: '48', name: 'Thành phố Đà Nẵng', short: 'Đà Nẵng', type: 'city', center: [16.0544, 108.2022], merged: 'Quảng Nam',
    areas: ['Hải Châu', 'Thanh Khê', 'Sơn Trà', 'Ngũ Hành Sơn', 'Liên Chiểu', 'Cẩm Lệ', 'Hòa Vang', 'Hội An', 'Tam Kỳ', 'Điện Bàn'] },
  { code: '31', name: 'Thành phố Hải Phòng', short: 'Hải Phòng', type: 'city', center: [20.8449, 106.6881], merged: 'Hải Dương',
    areas: ['Hồng Bàng', 'Ngô Quyền', 'Lê Chân', 'Hải An', 'Kiến An', 'Dương Kinh', 'Đồ Sơn', 'Thủy Nguyên', 'An Dương', 'Hải Dương', 'Chí Linh'] },
  { code: '92', name: 'Thành phố Cần Thơ', short: 'Cần Thơ', type: 'city', center: [10.0452, 105.7469], merged: 'Sóc Trăng, Hậu Giang',
    areas: ['Ninh Kiều', 'Bình Thủy', 'Cái Răng', 'Ô Môn', 'Thốt Nốt', 'Sóc Trăng', 'Vị Thanh', 'Ngã Bảy'] },
  { code: '46', name: 'Thành phố Huế', short: 'Huế', type: 'city', center: [16.4637, 107.5909],
    areas: ['Trung tâm Huế', 'Hương Thủy', 'Hương Trà', 'Phong Điền', 'Phú Vang', 'Phú Lộc'] },

  // ---- 28 tỉnh ----
  { code: '24', name: 'Tỉnh Bắc Ninh', short: 'Bắc Ninh', type: 'province', center: [21.2731, 106.1946], merged: 'Bắc Giang', areas: ['Bắc Ninh', 'Từ Sơn', 'Bắc Giang', 'Yên Phong', 'Quế Võ'] },
  { code: '04', name: 'Tỉnh Cao Bằng', short: 'Cao Bằng', type: 'province', center: [22.6657, 106.2577], areas: ['Cao Bằng'] },
  { code: '11', name: 'Tỉnh Điện Biên', short: 'Điện Biên', type: 'province', center: [21.386, 103.023], areas: ['Điện Biên Phủ'] },
  { code: '22', name: 'Tỉnh Quảng Ninh', short: 'Quảng Ninh', type: 'province', center: [20.9599, 107.0425], areas: ['Hạ Long', 'Cẩm Phả', 'Uông Bí', 'Móng Cái'] },
  { code: '12', name: 'Tỉnh Lai Châu', short: 'Lai Châu', type: 'province', center: [22.3964, 103.4582], areas: ['Lai Châu'] },
  { code: '20', name: 'Tỉnh Lạng Sơn', short: 'Lạng Sơn', type: 'province', center: [21.8537, 106.7615], areas: ['Lạng Sơn'] },
  { code: '14', name: 'Tỉnh Sơn La', short: 'Sơn La', type: 'province', center: [21.3256, 103.9188], areas: ['Sơn La', 'Mộc Châu'] },
  { code: '38', name: 'Tỉnh Thanh Hóa', short: 'Thanh Hóa', type: 'province', center: [19.8067, 105.7852], areas: ['Thanh Hóa', 'Sầm Sơn', 'Bỉm Sơn'] },
  { code: '40', name: 'Tỉnh Nghệ An', short: 'Nghệ An', type: 'province', center: [18.6796, 105.6813], areas: ['Vinh', 'Cửa Lò', 'Thái Hòa'] },
  { code: '42', name: 'Tỉnh Hà Tĩnh', short: 'Hà Tĩnh', type: 'province', center: [18.342, 105.9057], areas: ['Hà Tĩnh', 'Hồng Lĩnh'] },
  { code: '08', name: 'Tỉnh Tuyên Quang', short: 'Tuyên Quang', type: 'province', center: [21.8236, 105.214], merged: 'Hà Giang', areas: ['Tuyên Quang', 'Hà Giang'] },
  { code: '15', name: 'Tỉnh Lào Cai', short: 'Lào Cai', type: 'province', center: [21.7229, 104.9113], merged: 'Yên Bái', areas: ['Yên Bái', 'Lào Cai', 'Sa Pa', 'Nghĩa Lộ'] },
  { code: '19', name: 'Tỉnh Thái Nguyên', short: 'Thái Nguyên', type: 'province', center: [21.5942, 105.8482], merged: 'Bắc Kạn', areas: ['Thái Nguyên', 'Sông Công', 'Phổ Yên', 'Bắc Kạn'] },
  { code: '25', name: 'Tỉnh Phú Thọ', short: 'Phú Thọ', type: 'province', center: [21.3227, 105.4019], merged: 'Vĩnh Phúc, Hòa Bình', areas: ['Việt Trì', 'Vĩnh Yên', 'Phúc Yên', 'Hòa Bình', 'Phú Thọ'] },
  { code: '33', name: 'Tỉnh Hưng Yên', short: 'Hưng Yên', type: 'province', center: [20.6464, 106.0511], merged: 'Thái Bình', areas: ['Hưng Yên', 'Mỹ Hào', 'Thái Bình'] },
  { code: '37', name: 'Tỉnh Ninh Bình', short: 'Ninh Bình', type: 'province', center: [20.2506, 105.9745], merged: 'Hà Nam, Nam Định', areas: ['Hoa Lư', 'Tam Điệp', 'Nam Định', 'Phủ Lý'] },
  { code: '44', name: 'Tỉnh Quảng Trị', short: 'Quảng Trị', type: 'province', center: [17.4689, 106.6223], merged: 'Quảng Bình', areas: ['Đồng Hới', 'Đông Hà', 'Quảng Trị', 'Ba Đồn'] },
  { code: '51', name: 'Tỉnh Quảng Ngãi', short: 'Quảng Ngãi', type: 'province', center: [15.1214, 108.8044], merged: 'Kon Tum', areas: ['Quảng Ngãi', 'Đức Phổ', 'Kon Tum'] },
  { code: '52', name: 'Tỉnh Gia Lai', short: 'Gia Lai', type: 'province', center: [13.7765, 109.2237], merged: 'Bình Định', areas: ['Quy Nhơn', 'Pleiku', 'An Nhơn', 'Hoài Nhơn', 'An Khê'] },
  { code: '56', name: 'Tỉnh Khánh Hòa', short: 'Khánh Hòa', type: 'province', center: [12.2388, 109.1967], merged: 'Ninh Thuận', areas: ['Nha Trang', 'Cam Ranh', 'Ninh Hòa', 'Phan Rang – Tháp Chàm'] },
  { code: '68', name: 'Tỉnh Lâm Đồng', short: 'Lâm Đồng', type: 'province', center: [11.9404, 108.4583], merged: 'Đắk Nông, Bình Thuận', areas: ['Đà Lạt', 'Bảo Lộc', 'Phan Thiết', 'La Gi', 'Gia Nghĩa'] },
  { code: '66', name: 'Tỉnh Đắk Lắk', short: 'Đắk Lắk', type: 'province', center: [12.6667, 108.05], merged: 'Phú Yên', areas: ['Buôn Ma Thuột', 'Buôn Hồ', 'Tuy Hòa', 'Sông Cầu'] },
  { code: '75', name: 'Tỉnh Đồng Nai', short: 'Đồng Nai', type: 'province', center: [10.9574, 106.8427], merged: 'Bình Phước', areas: ['Biên Hòa', 'Long Khánh', 'Nhơn Trạch', 'Long Thành', 'Trảng Bom', 'Đồng Xoài'] },
  { code: '80', name: 'Tỉnh Tây Ninh', short: 'Tây Ninh', type: 'province', center: [10.5359, 106.4137], merged: 'Long An', areas: ['Tân An', 'Tây Ninh', 'Bến Lức', 'Đức Hòa', 'Trảng Bàng'] },
  { code: '82', name: 'Tỉnh Đồng Tháp', short: 'Đồng Tháp', type: 'province', center: [10.36, 106.36], merged: 'Tiền Giang', areas: ['Mỹ Tho', 'Cao Lãnh', 'Sa Đéc', 'Gò Công', 'Hồng Ngự'] },
  { code: '86', name: 'Tỉnh Vĩnh Long', short: 'Vĩnh Long', type: 'province', center: [10.2537, 105.9722], merged: 'Bến Tre, Trà Vinh', areas: ['Vĩnh Long', 'Bến Tre', 'Trà Vinh', 'Bình Minh'] },
  { code: '91', name: 'Tỉnh An Giang', short: 'An Giang', type: 'province', center: [10.0125, 105.0809], merged: 'Kiên Giang', areas: ['Rạch Giá', 'Long Xuyên', 'Châu Đốc', 'Phú Quốc', 'Hà Tiên'] },
  { code: '96', name: 'Tỉnh Cà Mau', short: 'Cà Mau', type: 'province', center: [9.1769, 105.1524], merged: 'Bạc Liêu', areas: ['Cà Mau', 'Bạc Liêu'] },
];

export const PROVINCE_BY_CODE = Object.fromEntries(PROVINCES.map((p) => [p.code, p]));
export const DEFAULT_PROVINCE_CODE = '79';

/** Tên hiển thị ngắn ("TP. Hồ Chí Minh", "Đà Nẵng"); mã lạ → chuỗi rỗng. */
export const provinceShort = (code) => PROVINCE_BY_CODE[code]?.short ?? '';

/** Danh sách khu vực (quận/huyện/thị xã cũ) của một tỉnh. */
export const areasOf = (code) => PROVINCE_BY_CODE[code]?.areas ?? [];

/** Bỏ dấu để tìm kiếm: "da nang" khớp "Đà Nẵng". */
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/** Lọc tỉnh/thành theo từ khóa (không dấu), khớp cả tên cũ đã sáp nhập: "binh duong" → TP. Hồ Chí Minh. */
export function searchProvinces(query) {
  const q = fold(query.trim());
  if (!q) return PROVINCES;
  return PROVINCES.filter((p) => fold(`${p.name} ${p.short} ${p.merged ?? ''} ${p.areas.join(' ')}`).includes(q));
}

/** Tỉnh/thành có trung tâm gần tọa độ nhất (ước lượng nhanh vùng của người dùng khi chỉ có GPS). */
export function nearestProvince(lat, lng) {
  let best = PROVINCES[0];
  let bestD = Infinity;
  for (const p of PROVINCES) {
    const d = (p.center[0] - lat) ** 2 + ((p.center[1] - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
