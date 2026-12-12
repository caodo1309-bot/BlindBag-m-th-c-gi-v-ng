import { todayIndex, toMinutes } from './timeAndFormat.js';

/**
 * Trạng thái hiển thị của một túi, tính từ state chung nên luôn đồng bộ giữa hai chế độ.
 * closed: lịch bán định kỳ tắt hôm nay · upcoming: chưa tới giờ mở bán
 * sold_out: hết túi · available: đang bán
 */
export function bagStatus(bag, state) {
  if (!state.schedules[bag.storeId].days[todayIndex()]) return 'closed';
  if (bag.openAt && state.clock < toMinutes(bag.openAt)) return 'upcoming';
  if (bag.qty <= 0) return 'sold_out';
  return 'available';
}

export const isLowStock = (bag, status) => status === 'available' && bag.qty <= 2;

export const STATUS_RANK = { available: 0, upcoming: 1, sold_out: 2, closed: 3 };

/** Nhãn trạng thái ngắn hiển thị trên ảnh túi. */
export function statusText(bag, status, low) {
  if (status === 'closed') return 'Nghỉ bán hôm nay';
  if (status === 'upcoming') return `Mở lúc ${bag.openAt}`;
  if (status === 'sold_out') return 'Đã hết túi';
  if (low) return `Chỉ còn ${bag.qty} túi`;
  return 'Còn túi';
}
