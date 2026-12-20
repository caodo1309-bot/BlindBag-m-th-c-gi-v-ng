import { REFUND_REASON, REVIEW_CRITERIA, REVIEW_TAGS, STORES, createSeedState } from '../data/mockData.js';
import { noticeKey, pickupExpiredNotice, pickupSoonNotice, statusNotice } from '../utils/notices.js';
import { formToBagFields } from '../utils/bagForm.js';
import { formatVnd, fromMinutes, realNowSec, realTime, simTime, toMinutes } from '../utils/timeAndFormat.js';
import { isScore } from '../utils/rating.js';
import { bagStatus } from '../utils/bagStatus.js';
import { sanitizeStoreEdits } from './persistence.js';
import {
  CUSTOMER_WALLET, WALLET_LIMITS, cashoutCustomer, creditTopup, escrowOrder, getAccount, payOrderWithWallet, refundOrderMoney,
  requestPayout, reviewPayout, settleOrder, splitAmount,
} from './walletLedger.js';

/**
 * Reducer duy nhất cho cả hai chế độ. Mỗi action làm việc trên bản sao (draft) rồi trả về,
 * nên Khách hàng và MyStore luôn đọc cùng một nguồn dữ liệu (và cùng được lưu xuống localStorage).
 */
export function blindBagReducer(state, action) {
  if (action.type === 'RESET') {
    const seed = createSeedState();
    // Giữ góc nhìn + phân hệ đang xem: đặt lại dữ liệu không đá người dùng ra khỏi màn hình hiện tại.
    return { ...seed, ui: { ...seed.ui, view: state.ui.view, mode: state.ui.mode } };
  }
  // Tab khác vừa ghi localStorage: lấy dữ liệu mới nhưng giữ chế độ/tab/bộ lọc đang xem ở tab này.
  if (action.type === 'HYDRATE') return { ...state, ...action.data, ui: state.ui };

  const s = structuredClone(state);
  const bag = (id) => s.bags.find((b) => b.id === id);
  const order = (id) => s.orders.find((o) => o.id === id);
  const now = () => `Hôm nay, ${fromMinutes(s.clock)}`;
  const stamp = () => ({ at: now(), atIso: new Date().toISOString() });
  const keys = new Set(s.notifiedKeys);
  // Một bút toán ví thất bại giữa chừng → bỏ toàn bộ bản sao (tương đương ROLLBACK của transaction trong SQL).
  let rollback = false;
  /** Thêm thông báo vào trung tâm, bỏ qua nếu khóa đã từng phát (chống trùng). */
  const notify = (key, notice, extra = {}) => {
    if (keys.has(key)) return;
    keys.add(key);
    s.noticeSeq += 1;
    s.notices.unshift({ id: s.noticeSeq, key, read: false, at: now(), atIso: new Date().toISOString(), ...notice, ...extra });
    s.notices = s.notices.slice(0, 50);
  };

  /**
   * Hủy một đơn đang chờ nhận và hoàn 100% về Ví BlindBag của khách ngay lập tức (order_refund),
   * đồng thời trừ doanh thu chờ của quán (pending_reversal). Đơn đã đối soát cho quán thì không hoàn được.
   */
  const refund = (o, { reason, restock = false }) => {
    if (o?.status !== 'pending' || o.settlement === 'settled') return;
    if (o.settlement === 'escrow' && !refundOrderMoney(s, o, reason, stamp()).ok) {
      rollback = true;
      return;
    }
    const b = bag(o.bagId);
    const amount = o.unitPrice * o.qty;
    o.status = 'refunded';
    o.closedAt = now();
    o.refund = { amount, method: o.settlement === 'reversed' ? 'wallet' : o.payment, at: now(), reason, today: true };
    b.soldToday = Math.max(0, b.soldToday - o.qty); // GMV & số túi đã bán của quán giảm tương ứng
    if (restock) b.qty += o.qty;
    // Thông báo cho khách được tạo ở bước theo dõi trạng thái cuối reducer.
  };

  /** Đổi khung giờ nhận của túi; đơn đang chờ nhận đi theo khung mới và khách được báo. */
  const changeWindow = (b, from, to) => {
    if (b.pickupFrom === from && b.pickupTo === to) return;
    b.pickupFrom = from;
    b.pickupTo = to;
    s.orders.filter((o) => o.bagId === b.id && o.status === 'pending').forEach((o) => {
      o.pickupFrom = from;
      o.pickupTo = to;
      notify(noticeKey.window(o), {
        kind: 'window_changed',
        title: `Quán đổi giờ nhận · ${o.id}`,
        text: `${STORES[b.storeId].name} đổi khung nhận đơn ${o.id} thành ${from} – ${to}.`,
        action: 'Kiểm tra lại giờ đến quầy.',
      }, { orderId: o.id });
    });
  };

  /**
   * Sang ngày kinh doanh mới (reset_recurring_bags trong SQL): túi "Lặp lại mỗi ngày" đang bật về số lượng mặc định,
   * túi không lặp lại về 0; số đã bán hôm nay về 0; giờ mở bán đặt lại theo cấu hình. Đơn & ví không đổi.
   */
  const startNewDay = () => {
    for (const b of s.bags) {
      b.soldToday = 0;
      b.qty = b.isActive !== false && b.isRecurring !== false ? b.dailyQty ?? b.qty : 0;
      b.openAt = b.saleOpen ?? null;
      b.notify = false;
    }
    s.orders.forEach((o) => { if (o.refund) o.refund.today = false; });
  };

  switch (action.type) {
    case 'SET_UI':
      Object.assign(s.ui, action.patch);
      break;
    case 'SET_TIME': // bảng kiểm thử thời gian: đặt giờ mô phỏng hoặc quay về giờ thực tế
      s.time = action.mode === 'real' ? realTime() : simTime(action.sec, action.ms);
      s.clock = Math.floor((action.mode === 'real' ? realNowSec() : s.time.baseSec) / 60);
      break;
    case 'TICK': { // đồng hồ sang phút mới: cập nhật phút + neo lại mốc mô phỏng (để F5 chỉ tính khoảng đóng trang)
      const newDate = typeof action.date === 'string' && action.date !== s.businessDate;
      if (action.minute === s.clock && !newDate) return state;
      if (newDate) {
        if (s.businessDate) startNewDay(); // lần đầu chỉ ghi nhận ngày, không đặt lại dữ liệu
        s.businessDate = action.date;
      }
      s.clock = action.minute;
      if (s.time.mode === 'sim') s.time = simTime(action.sec, action.ms);
      break;
    }
    case 'NEW_DAY': // bảng kiểm thử thời gian: mô phỏng sang ngày hôm sau
      startNewDay();
      break;
    case 'BAG_SAVE': {
      // Tạo mới / chỉnh sửa / nhân bản túi (merchant_upsert_bag). Đơn đã đặt giữ nguyên giá lúc thanh toán.
      const fields = formToBagFields(action.form);
      if (!fields || !STORES[action.storeId]) return state;
      const { saleOpen, pickupFrom, pickupTo, ...rest } = fields;
      if (action.bagId) {
        const b = bag(action.bagId);
        if (!b || b.storeId !== action.storeId) return state;
        // Chỉ tính lại giờ mở bán hôm nay khi quán đổi cấu hình (không đóng lại suất đã "Mở bán ngay").
        if ((b.saleOpen ?? null) !== saleOpen) b.openAt = saleOpen && s.clock < toMinutes(saleOpen) ? saleOpen : null;
        Object.assign(b, rest, { saleOpen });
        changeWindow(b, pickupFrom, pickupTo);
      } else {
        s.bagSeq = (s.bagSeq ?? 100) + 1;
        s.bags.unshift({
          id: `s${s.bagSeq}`, storeId: action.storeId, ...rest, saleOpen, pickupFrom, pickupTo,
          qty: rest.dailyQty, soldToday: 0, notify: false, isActive: true,
          openAt: saleOpen && s.clock < toMinutes(saleOpen) ? saleOpen : null,
        });
      }
      break;
    }
    case 'BAG_SET_ACTIVE': {
      // Công tắc Bật/Tắt mở bán: tắt thì khách không thấy & không đặt được; đơn đã đặt vẫn giao bình thường.
      const b = bag(action.bagId);
      if (!b || (b.isActive !== false) === !!action.active) return state;
      b.isActive = !!action.active;
      break;
    }
    case 'PICKUP_ALERT': {
      // Phát từ ClockProvider khi đơn đang chờ còn ≤ 15 phút hoặc đã quá giờ nhận.
      const o = order(action.orderId);
      if (o?.status !== 'pending') return state;
      const name = bag(o.bagId).name;
      if (action.kind === 'expired') notify(noticeKey.pickupExpired(o), pickupExpiredNotice(o, name), { orderId: o.id });
      else notify(noticeKey.pickupSoon(o), pickupSoonNotice(o, name, action.remaining), { orderId: o.id });
      break;
    }
    case 'TOGGLE_NOTIFY': {
      const b = bag(action.bagId);
      b.notify = !b.notify;
      break;
    }
    case 'BUY': {
      // book_bag_with_wallet / thanh toán VietQR: kiểm tra → trừ tồn kho → tạo đơn → ghi sổ, tất cả hoặc không gì cả.
      const b = bag(action.bagId);
      if (!action.idemKey || s.orders.some((o) => o.idemKey === action.idemKey)) return state; // bấm 2 lần / gửi lại
      if (!['wallet', 'momo', 'vietqr'].includes(action.payment)) return state;
      if (bagStatus(b, s) !== 'available' || !Number.isInteger(action.qty) || action.qty < 1 || action.qty > b.qty) return state;
      if (s.orders.some((o) => o.id === action.orderId)) return state;
      b.qty -= action.qty;
      b.soldToday += action.qty;
      s.orderSeq += 1;
      const { fee, net } = splitAmount(b.price * action.qty, s.commissionRate);
      const o = {
        id: action.orderId, bagId: b.id, storeId: b.storeId, qty: action.qty,
        unitPrice: b.price, originalPrice: b.originalPrice, payment: action.payment,
        status: 'pending', placedAt: now(), pickupFrom: b.pickupFrom, pickupTo: b.pickupTo,
        commissionRate: s.commissionRate, fee, net, settlement: 'none', idemKey: action.idemKey,
        pickupToAtPayment: b.pickupTo, // như orders.pickup_end trong SQL: quán đổi giờ sớm hơn cũng không đối soát sớm
      };
      s.orders.unshift(o);
      const paid = action.payment === 'wallet' ? payOrderWithWallet(s, o, action.idemKey, stamp()) : escrowOrder(s, o, stamp());
      if (!paid.ok) return state; // không đủ số dư / ví bị khóa → không có gì thay đổi
      s.unseenOrders[b.storeId] = (s.unseenOrders[b.storeId] || 0) + 1;
      break;
    }
    case 'PICKUP': {
      // confirm_order_pickup: đơn hoàn tất → đối soát ngay doanh thu chờ sang số dư có thể rút của quán.
      const o = order(action.orderId);
      if (o?.status !== 'pending') return state;
      o.status = 'done';
      o.closedAt = now();
      if (!settleOrder(s, o, 'pickup', stamp()).ok) return state;
      break;
    }
    case 'STORE_UPDATE_LOCATION': {
      // Chủ quán cập nhật địa chỉ toàn quốc (tỉnh/thành → khu vực → phường/xã → số nhà) + tọa độ ghim.
      const clean = sanitizeStoreEdits({ [action.storeId]: action.location })[action.storeId];
      if (!clean?.provinceCode) return state;
      const { phone } = s.storeEdits?.[action.storeId] ?? {};
      s.storeEdits = { ...(s.storeEdits ?? {}), [action.storeId]: { ...clean, ...(phone ? { phone } : {}) } };
      break;
    }
    case 'STORE_UPDATE_CONTACT': {
      const merged = { ...(s.storeEdits?.[action.storeId] ?? {}), phone: action.contact?.phone };
      const clean = sanitizeStoreEdits({ [action.storeId]: merged })[action.storeId];
      if (!clean?.phone) return state;
      s.storeEdits = { ...(s.storeEdits ?? {}), [action.storeId]: clean };
      break;
    }
    case 'SET_PICKUP_METHOD': {
      // Khách báo sẽ nhờ tài xế lấy hộ (hoặc đổi lại tự đến). Chỉ là ghi chú cho quán: không đổi tiền, không đổi trạng thái.
      const o = order(action.orderId);
      if (o?.status !== 'pending' || !['self', 'shipper'].includes(action.method)) return state;
      if ((o.pickupMethod ?? 'self') === action.method) return state;
      o.pickupMethod = action.method;
      o.pickupMethodAt = now();
      if (action.method === 'shipper') s.unseenOrders[o.storeId] = (s.unseenOrders[o.storeId] || 0) + 1; // MyStore hiện chấm báo
      break;
    }
    case 'WALLET_TOPUP': {
      // Webhook PayOS/VietQR báo có tiền (handle_bank_transfer): idempotent theo mã giao dịch ngân hàng.
      const r = creditTopup(s, { amount: action.amount, ref: action.ref, at: stamp() });
      if (!r.ok || r.replayed) return state;
      notify(`topup:${action.ref}`, {
        kind: 'wallet_topup',
        title: `Nạp tiền thành công · +${formatVnd(action.amount)}`,
        text: `Ví BlindBag vừa được cộng ${formatVnd(action.amount)}. Số dư khả dụng: ${formatVnd(getAccount(s.wallet, CUSTOMER_WALLET).available)}.`,
        action: 'Dùng số dư để đặt giữ chỗ túi giờ vàng trong 1 chạm.',
      });
      break;
    }
    case 'WALLET_CASHOUT': {
      const r = cashoutCustomer(s, { amount: action.amount, key: action.key, bankLabel: action.bankLabel, at: stamp() });
      if (!r.ok || r.replayed) return state;
      break;
    }
    case 'BANK_SAVE':
      s.wallet.banks[action.storeId] = { ...action.bank, updatedAt: now() };
      break;
    case 'PAYOUT_REQUEST': {
      const r = requestPayout(s, { storeId: action.storeId, amount: action.amount, key: action.key, at: stamp() });
      if (!r.ok || r.replayed) return state;
      break;
    }
    case 'PAYOUT_REVIEW': {
      const r = reviewPayout(s, { payoutId: action.payoutId, approve: action.approve, note: action.note, bankRef: action.bankRef, at: stamp() });
      if (!r.ok || r.replayed) return state;
      break;
    }
    case 'REFUND': // quán hủy từng đơn (có thể trả túi về kho)
      action.orderIds.forEach((id) => refund(order(id), { reason: REFUND_REASON.storeCancel, restock: action.restock }));
      break;
    case 'ADJUST_QTY': {
      const b = bag(action.bagId);
      b.qty = Math.max(0, b.qty + action.delta);
      break;
    }
    case 'SOLD_OUT': {
      // "Hết hàng hôm nay": về 0 túi và hủy + hoàn tiền mọi đơn đang chờ nhận của suất này.
      const b = bag(action.bagId);
      b.qty = 0;
      s.orders.filter((o) => o.bagId === b.id && o.status === 'pending').forEach((o) => refund(o, { reason: REFUND_REASON.soldOut }));
      break;
    }
    case 'SHORTAGE': {
      // Quán giảm suất xuống thấp hơn số túi khách đã giữ chỗ: hủy các đơn được chọn (mới nhất trước).
      bag(action.bagId).qty = 0;
      action.orderIds.forEach((id) => refund(order(id), { reason: REFUND_REASON.soldOut }));
      break;
    }
    case 'SET_WINDOW':
      changeWindow(bag(action.bagId), action.from, action.to);
      break;
    case 'OPEN_NOW':
      bag(action.bagId).openAt = null;
      break;
    case 'TOGGLE_DAY': {
      const days = s.schedules[action.storeId].days;
      days[action.day] = days[action.day] ? 0 : 1;
      break;
    }
    case 'SET_OPEN_TIME':
      s.schedules[action.storeId].openTime = action.time;
      break;
    case 'SET_COMMISSION':
      s.commissionRate = action.rate;
      break;
    case 'SAVE_REVIEW': {
      // Chỉ đơn "Đã hoàn tất" mới được đánh giá; đủ 4 tiêu chí, mỗi tiêu chí 1–5 sao.
      const o = order(action.orderId);
      if (o?.status !== 'done' || !REVIEW_CRITERIA.every((c) => isScore(action.scores[c.id]))) return state;
      const prev = s.reviews[o.id];
      delete s.reviews[o.id]; // chèn lại ở cuối để danh sách "mới cập nhật" xếp đúng thứ tự
      s.reviews[o.id] = {
        orderId: o.id, storeId: o.storeId, bagId: o.bagId,
        scores: Object.fromEntries(REVIEW_CRITERIA.map((c) => [c.id, action.scores[c.id]])),
        tags: action.tags.filter((t) => REVIEW_TAGS.includes(t)),
        note: action.note.trim().slice(0, 200),
        createdAt: prev?.createdAt ?? now(),
        updatedAt: now(),
      };
      break;
    }
    case 'MARK_SEEN':
      s.unseenOrders[action.storeId] = 0;
      break;
    case 'MARK_NOTICES_READ':
      s.notices.forEach((n) => { n.read = true; });
      break;
    case 'MARK_NOTICE_READ': {
      const n = s.notices.find((x) => x.id === action.id);
      if (n) n.read = true;
      break;
    }
    case 'MARK_ANNOUNCED': // đã bật toast cho các thông báo này → F5 / chuyển tab không bật lại
      s.notices.forEach((n) => { if (action.ids.includes(n.id)) n.announced = true; });
      break;
    case 'CLEAR_NOTICES': // xóa khỏi hộp thư; khóa vẫn giữ nên không bị tạo lại
      s.notices = [];
      break;
    case 'DISMISS_NOTICE':
      s.notices = s.notices.filter((n) => n.id !== action.id);
      break;
    default:
      return state;
  }
  if (rollback) return state;

  // Tự đối soát (settle_due_orders): đơn quá khung nhận + 30 phút mà không khiếu nại → tiền về số dư có thể rút của quán.
  // Mốc tính theo khung giờ lúc khách trả tiền (hoặc khung mới nếu quán gia hạn), không bao giờ sớm hơn.
  for (const o of s.orders) {
    const end = Math.max(toMinutes(o.pickupTo), toMinutes(o.pickupToAtPayment ?? o.pickupTo));
    if (o.status === 'pending' && o.settlement === 'escrow' && s.clock >= end + WALLET_LIMITS.settleGraceMin) {
      settleOrder(s, o, 'auto', stamp());
    }
  }

  // Túi khách đã bật "Nhắc khi có lại" vừa mở bán trở lại → tạo thông báo.
  for (const b of s.bags) {
    if (b.notify && bagStatus(b, s) === 'available') {
      b.notify = false;
      notify(noticeKey.restock(b, s.clock), {
        kind: 'restock',
        title: `Có túi trở lại · ${STORES[b.storeId].name}`,
        text: `“${b.name}” vừa mở bán, còn ${b.qty} túi.`,
        action: 'Vào Khám phá để đặt giữ chỗ trước khi hết.',
      });
    }
  }

  // Theo dõi trạng thái đơn: mọi thay đổi (dù từ MyStore, tab khác hay dữ liệu cũ) đều được ghi một lần.
  for (const o of [...s.orders].reverse()) {
    if (s.orderStatusLog[o.id] === o.status) continue;
    s.orderStatusLog[o.id] = o.status;
    notify(noticeKey.status(o), statusNotice(o, bag(o.bagId).name), { orderId: o.id, status: o.status });
  }

  s.notifiedKeys = [...keys].slice(-500);
  return s;
}
