import { PAYMENT_LABEL, REFUND_ETA, STORES } from '../data/mockData.js';
import { formatVnd } from './timeAndFormat.js';

/**
 * Khóa chống trùng: mỗi (đơn, sự kiện, mốc) chỉ sinh MỘT thông báo trong suốt vòng đời dữ liệu.
 * Khóa được lưu trong state.notifiedKeys (localStorage) nên chuyển tab, F5 hay xóa thông báo
 * cũng không tạo lại. Khóa sát giờ gồm cả giờ kết thúc: quán đổi khung giờ thì được nhắc lại cho khung mới.
 */
export const noticeKey = {
  status: (o) => `${o.id}:status:${o.status}`,
  pickupSoon: (o) => `${o.id}:pickup_soon:${o.pickupTo}`,
  pickupExpired: (o) => `${o.id}:pickup_expired:${o.pickupTo}`,
  window: (o) => `${o.id}:window:${o.pickupFrom}-${o.pickupTo}`,
  restock: (bag, clock) => `restock:${bag.id}:${clock}`,
};

/** Nội dung thông báo khi trạng thái đơn đổi: tên quán, mã đơn, trạng thái mới, việc nên làm tiếp. */
export function statusNotice(o, bagName) {
  const store = STORES[o.storeId].name;
  if (o.status === 'pending') {
    return {
      kind: 'order_created',
      title: `Đặt giữ chỗ thành công · ${o.id}`,
      text: `${store}: ${bagName} × ${o.qty}, trạng thái “Đang chờ nhận”. Khung nhận ${o.pickupFrom} – ${o.pickupTo} hôm nay.`,
      action: 'Đến quầy trong khung giờ, đọc mã đơn cho nhân viên rồi vuốt xác nhận đã nhận.',
    };
  }
  if (o.status === 'done') {
    return {
      kind: 'order_done',
      title: `Đã nhận túi · ${o.id}`,
      text: `${store}: đơn chuyển sang “Đã hoàn tất”.`,
      action: 'Đánh giá túi trong Đơn của tôi để giúp quán và khách khác.',
    };
  }
  const r = o.refund;
  return {
    kind: 'order_refunded',
    title: `Đơn bị hủy & hoàn tiền · ${o.id}`,
    text: `${store}: ${r?.reason ?? 'cửa hàng hủy suất'}. Đã hoàn 100% ${formatVnd(r?.amount ?? o.unitPrice * o.qty)} về ${PAYMENT_LABEL[r?.method ?? o.payment]} lúc ${r?.at ?? o.closedAt} — ${REFUND_ETA[r?.method ?? o.payment]}.`,
    action: r?.method === 'wallet' ? 'Số dư đã cộng lại vào Ví BlindBag, dùng ngay để đặt túi khác.' : 'Bạn không cần làm gì thêm. Có thể đặt túi khác ở Khám phá.',
  };
}

export function pickupSoonNotice(o, bagName, leftSec) {
  return {
    kind: 'pickup_soon',
    title: `Sắp hết giờ nhận túi · ${o.id}`,
    text: `${STORES[o.storeId].name}: ${bagName} × ${o.qty} — còn khoảng ${Math.max(1, Math.ceil(leftSec / 60))} phút (khung nhận kết thúc lúc ${o.pickupTo}).`,
    action: 'Đến quầy ngay. Quá giờ, quán có thể xử lý túi và đơn không được hoàn tiền.',
  };
}

export function pickupExpiredNotice(o, bagName) {
  return {
    kind: 'pickup_expired',
    title: `Đã quá giờ nhận túi · ${o.id}`,
    text: `${STORES[o.storeId].name}: ${bagName} × ${o.qty} — khung nhận đã kết thúc lúc ${o.pickupTo}.`,
    action: 'Liên hệ quán nếu bạn đang trên đường tới; đơn quá giờ không được hoàn tiền (giả lập).',
  };
}
