import { todayIndex, toMinutes } from './timeAndFormat.js';

/**
 * Trạng thái hiển thị của một túi, tính từ state chung nên luôn đồng bộ giữa hai chế độ.
 * hidden: quán tạm ẩn túi (công tắc Bật/Tắt mở bán) · closed: lịch bán định kỳ tắt hôm nay · upcoming: chưa tới giờ mở bán
 * ended: đã qua khung giờ nhận hôm nay (không bán tiếp: khách trả tiền xong cũng không kịp nhận túi)
 * sold_out: hết túi · available: đang bán
 */
export function bagStatus(bag, state) {
  if (bag.isActive === false) return 'hidden';
  if (!state.schedules[bag.storeId].days[todayIndex()]) return 'closed';
  if (state.clock >= toMinutes(bag.pickupTo)) return 'ended';
  if (bag.openAt && state.clock < toMinutes(bag.openAt)) return 'upcoming';
  if (bag.qty <= 0) return 'sold_out';
  return 'available';
}

export const isLowStock = (bag, status) => status === 'available' && bag.qty <= 2;

export const STATUS_RANK = { available: 0, upcoming: 1, sold_out: 2, ended: 3, closed: 4, hidden: 5 };

/** Nhãn trạng thái ngắn hiển thị trên ảnh túi. */
export function statusText(bag, status, low) {
  if (status === 'hidden') return 'Tạm ngừng bán';
  if (status === 'closed') return 'Nghỉ bán hôm nay';
  if (status === 'ended') return 'Hết giờ nhận hôm nay';
  if (status === 'upcoming') return `Mở lúc ${bag.openAt}`;
  if (status === 'sold_out') return 'Đã hết túi';
  if (low) return `Chỉ còn ${bag.qty} túi`;
  return 'Còn túi';
}
