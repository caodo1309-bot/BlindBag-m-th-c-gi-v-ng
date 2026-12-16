// Sổ cái Ví BlindBag cho bản demo (localStorage) — mô phỏng 1:1 các RPC trong supabase/wallet_schema.sql.
//
// Quy tắc giống hệt phía PostgreSQL:
//   - Số dư chỉ đổi qua post(): kiểm tra ví không bị khóa, số dư không âm, rồi ghi 1 dòng sổ cái bất biến.
//   - Mỗi dòng có idempotency key; key đã tồn tại → bỏ qua (không cộng/trừ lần 2).
//   - Tiền là số nguyên đồng. Phí nền tảng làm tròn half-up, quán nhận phần còn lại.
//   - Doanh thu ròng của quán vào `pending` (ký quỹ) khi khách trả tiền, chỉ sang `available`
//     khi khách nhận túi hoặc quá khung nhận + 30 phút.
// Mọi hàm ghi đều làm việc trên BẢN SAO state trong reducer: lỗi giữa chừng → reducer trả state cũ
// (giống ROLLBACK của transaction).

export const CUSTOMER_WALLET = 'customer:me';
export const PLATFORM_WALLET = 'platform';
export const storeWalletId = (storeId) => `store:${storeId}`;

/** Khớp hàm wallet_settings() trong SQL. */
/**
 * Mô tả phạm vi số dư — dùng NGUYÊN VĂN ở mọi nơi nói về số dư (ví, đặt túi, nạp tiền).
 * Số dư là tiền thật (VNĐ) chỉ dùng trả cho hàng hóa vật lý (túi thực phẩm nhận tại quầy),
 * không phải tiền ảo / vật phẩm số → nằm ngoài phạm vi In-App Purchase (App Store 3.1.3(e), Google Play Payments).
 */
export const WALLET_SCOPE_NOTE = 'Số dư thanh toán & hoàn tiền dùng riêng cho việc đặt giữ chỗ thực phẩm vật lý tại các cửa hàng đối tác của BlindBag';

export const WALLET_LIMITS = {
  minTopup: 10000,
  maxTopup: 10000000,
  maxBalance: 20000000,
  minPayout: 100000,
  maxPayout: 50000000,
  settleGraceMin: 30,
};

/** Ngân hàng phổ biến (mã BIN Napas dùng cho VietQR). */
export const BANKS = [
  { bin: '970436', name: 'Vietcombank' },
  { bin: '970418', name: 'BIDV' },
  { bin: '970415', name: 'VietinBank' },
  { bin: '970405', name: 'Agribank' },
  { bin: '970407', name: 'Techcombank' },
  { bin: '970422', name: 'MB Bank' },
  { bin: '970416', name: 'ACB' },
  { bin: '970432', name: 'VPBank' },
  { bin: '970423', name: 'TPBank' },
  { bin: '970403', name: 'Sacombank' },
];

export const TXN_LABEL = {
  topup: 'Nạp tiền vào ví',
  order_payment: 'Thanh toán túi',
  order_refund: 'Hoàn tiền đơn',
  order_escrow: 'Doanh thu chờ giao túi',
  order_settlement: 'Đối soát · tiền có thể rút',
  pending_reversal: 'Hủy doanh thu chờ',
  commission_escrow: 'Phí nền tảng chờ',
  commission_settlement: 'Ghi nhận phí nền tảng',
  commission_reversal: 'Hủy phí nền tảng',
  payout_request: 'Lệnh rút tiền',
  payout_reversal: 'Hoàn lệnh rút bị từ chối',
  customer_cashout: 'Hoàn số dư về ngân hàng',
};

/** Phí nền tảng (half-up đến đồng) và phần quán thực nhận. `rate` là phần trăm (15 = 15%). */
export function splitAmount(gross, rate) {
  const fee = Math.floor((gross * rate * 100 + 5000) / 10000);
  return { fee, net: gross - fee };
}

/** Số tiền của một đơn kèm phí/thực nhận (đơn cũ chưa có thì tính theo tỷ lệ truyền vào). */
export function orderMoney(o, fallbackRate = 15) {
  const gross = o.unitPrice * o.qty;
  const rate = o.commissionRate ?? fallbackRate;
  const { fee, net } = o.fee != null ? { fee: o.fee, net: o.net } : splitAmount(gross, rate);
  return { gross, rate, fee, net };
}

export function createEmptyWallet() {
  return {
    walletCode: 'K7QM2XNA', // mã định danh nạp tiền của khách demo → nội dung CK "NAP K7QM2XNA"
    accounts: {},
    txns: [],               // mới nhất trước
    payouts: [],            // mới nhất trước
    banks: {},
    txSeq: 0,
    payoutSeq: 5000,
  };
}

export const getAccount = (wallet, id) => wallet.accounts[id] ?? { available: 0, pending: 0, status: 'active' };

const fail = (code, detail) => ({ ok: false, code, detail });
const OK = { ok: true };

/**
 * Ghi 1 dòng sổ cái và cập nhật số dư (điểm DUY NHẤT làm đổi số dư).
 * @returns {{ok:true, replayed?:true} | {ok:false, code:string}}
 */
export function post(w, { walletId, type, dAvail = 0, dPending = 0, key, orderId = null, payoutId = null, note = '', at = '', atIso = '' }) {
  if (w.txns.some((t) => t.key === key)) return { ok: true, replayed: true };
  const acc = (w.accounts[walletId] ??= { available: 0, pending: 0, status: 'active' });
  if (acc.status === 'frozen' && (type === 'order_payment' || type === 'payout_request')) return fail('WALLET_FROZEN');
  const available = acc.available + dAvail;
  const pending = acc.pending + dPending;
  if (available < 0) return fail('INSUFFICIENT_FUNDS', { available: acc.available, required: -dAvail, shortfall: -available });
  if (pending < 0) return fail('LEDGER_PENDING_NEGATIVE');
  if (walletId === CUSTOMER_WALLET && type === 'topup' && available > WALLET_LIMITS.maxBalance) return fail('WALLET_LIMIT_EXCEEDED');
  acc.available = available;
  acc.pending = pending;
  w.txSeq += 1;
  w.txns.unshift({
    id: `GD${String(w.txSeq).padStart(6, '0')}`, walletId, type, dAvail, dPending,
    availableAfter: available, pendingAfter: pending, key, orderId, payoutId, note, at, atIso,
  });
  return OK;
}

/** Chạy lần lượt nhiều bút toán; dừng ở lỗi đầu tiên (reducer sẽ bỏ cả bản sao → như ROLLBACK). */
function postAll(w, entries) {
  for (const e of entries) {
    const r = post(w, e);
    if (!r.ok) return r;
  }
  return OK;
}

// ---------------------------------------------------------------------------
// Nghiệp vụ (đều nhận bản sao `s` của state; `at` = { at, atIso } cho dòng sổ cái)
// ---------------------------------------------------------------------------

/** Ký quỹ cho quán + phí nền tảng khi đơn đã được thanh toán (Ví hoặc VietQR). */
export function escrowOrder(s, o, at) {
  const { fee, net } = orderMoney(o, s.commissionRate);
  o.settlement = 'escrow';
  return postAll(s.wallet, [
    net > 0 && { ...at, walletId: storeWalletId(o.storeId), type: 'order_escrow', dPending: net, key: `escrow:${o.id}`, orderId: o.id, note: `Doanh thu chờ giao túi · ${o.id}` },
    fee > 0 && { ...at, walletId: PLATFORM_WALLET, type: 'commission_escrow', dPending: fee, key: `fee-escrow:${o.id}`, orderId: o.id, note: `Phí nền tảng chờ đối soát · ${o.id}` },
  ].filter(Boolean));
}

/** book_bag_with_wallet: trừ ví khách rồi ký quỹ cho quán. */
export function payOrderWithWallet(s, o, key, at) {
  const r = post(s.wallet, { ...at, walletId: CUSTOMER_WALLET, type: 'order_payment', dAvail: -(o.unitPrice * o.qty), key, orderId: o.id, note: `Thanh toán túi · ${o.id}` });
  return r.ok ? escrowOrder(s, o, at) : r;
}

/** Hoàn 100% về Ví khách + đảo ký quỹ quán & phí nền tảng. Chỉ đơn còn ở escrow. */
export function refundOrderMoney(s, o, reason, at) {
  if (o.settlement !== 'escrow') return fail('ORDER_NOT_REFUNDABLE');
  const { gross, fee, net } = orderMoney(o, s.commissionRate);
  const r = postAll(s.wallet, [
    { ...at, walletId: CUSTOMER_WALLET, type: 'order_refund', dAvail: gross, key: `refund:${o.id}`, orderId: o.id, note: `Hoàn 100% đơn ${o.id} · ${reason}` },
    net > 0 && { ...at, walletId: storeWalletId(o.storeId), type: 'pending_reversal', dPending: -net, key: `reversal:${o.id}`, orderId: o.id, note: `Hủy doanh thu chờ · ${o.id} · ${reason}` },
    fee > 0 && { ...at, walletId: PLATFORM_WALLET, type: 'commission_reversal', dPending: -fee, key: `fee-reversal:${o.id}`, orderId: o.id, note: `Hủy phí · ${o.id}` },
  ].filter(Boolean));
  if (r.ok) o.settlement = 'reversed';
  return r;
}

/** settle_order_to_merchant_wallet: pending → available cho quán (và nền tảng). */
export function settleOrder(s, o, by, at) {
  if (o.settlement !== 'escrow') return OK;
  const { fee, net } = orderMoney(o, s.commissionRate);
  const why = by === 'auto' ? `quá giờ nhận ${WALLET_LIMITS.settleGraceMin} phút, không khiếu nại` : 'khách đã nhận túi';
  const r = postAll(s.wallet, [
    net > 0 && { ...at, walletId: storeWalletId(o.storeId), type: 'order_settlement', dAvail: net, dPending: -net, key: `settle:${o.id}`, orderId: o.id, note: `Đối soát ${o.id} · ${why}` },
    fee > 0 && { ...at, walletId: PLATFORM_WALLET, type: 'commission_settlement', dAvail: fee, dPending: -fee, key: `fee-settle:${o.id}`, orderId: o.id, note: `Ghi nhận phí · ${o.id}` },
  ].filter(Boolean));
  if (r.ok) {
    o.settlement = 'settled';
    o.settledAt = at.at;
    o.settledBy = by;
  }
  return r;
}

/** handle_bank_transfer (nạp tiền): idempotent theo mã giao dịch ngân hàng. */
export function creditTopup(s, { amount, ref, at }) {
  const err = checkTopupAmount(amount);
  if (err) return fail(err);
  return post(s.wallet, { ...at, walletId: CUSTOMER_WALLET, type: 'topup', dAvail: amount, key: `bank:payos:${ref}`, note: `Nạp qua VietQR · ${ref}` });
}

/**
 * Khách yêu cầu hoàn toàn bộ số dư chưa dùng về tài khoản ngân hàng (vd. trước khi xóa tài khoản).
 * Trừ available ngay, idempotent theo key; bộ phận hỗ trợ chuyển khoản thủ công (bản demo: giả lập).
 */
export function cashoutCustomer(s, { amount, key, bankLabel, at }) {
  if (!Number.isInteger(amount) || amount <= 0) return fail('INVALID_AMOUNT');
  return post(s.wallet, { ...at, walletId: CUSTOMER_WALLET, type: 'customer_cashout', dAvail: -amount, key, note: `Hoàn số dư về ${bankLabel || 'tài khoản ngân hàng của bạn'}` });
}

/** request_merchant_payout: trừ ngay available, tạo lệnh chờ duyệt. */
export function requestPayout(s, { storeId, amount, key, at }) {
  const w = s.wallet;
  const existing = w.payouts.find((p) => p.key === key);
  if (existing) return { ok: true, replayed: true, payout: existing };
  const err = checkPayout(w, storeId, amount);
  if (err) return fail(err);
  const bank = w.banks[storeId];
  w.payoutSeq += 1;
  const payout = {
    id: `RT${w.payoutSeq}`, storeId, amount, status: 'pending', key,
    bank: { ...bank }, createdAt: at.at, createdAtIso: at.atIso,
  };
  const r = post(w, { ...at, walletId: storeWalletId(storeId), type: 'payout_request', dAvail: -amount, key, payoutId: payout.id, note: `Lệnh rút ${payout.id} về ${bank.bankName} ••${bank.accountNumber.slice(-4)}` });
  if (!r.ok) return r;
  w.payouts.unshift(payout);
  return { ok: true, payout };
}

/** admin_review_payout: duyệt (đã chuyển khoản) hoặc từ chối (hoàn lại available). */
export function reviewPayout(s, { payoutId, approve, note, bankRef, at }) {
  const p = s.wallet.payouts.find((x) => x.id === payoutId);
  if (!p) return fail('PAYOUT_NOT_FOUND');
  if (p.status !== 'pending') return { ok: true, replayed: true };
  if (!approve) {
    const r = post(s.wallet, { ...at, walletId: storeWalletId(p.storeId), type: 'payout_reversal', dAvail: p.amount, key: `payout-reversal:${p.id}`, payoutId: p.id, note: `Hoàn lệnh rút ${p.id} bị từ chối: ${note}` });
    if (!r.ok) return r;
  }
  Object.assign(p, { status: approve ? 'paid' : 'rejected', reviewedAt: at.at, reviewNote: note || '', bankRef: approve ? bankRef : null });
  return OK;
}

// ---------------------------------------------------------------------------
// Kiểm tra (thuần, chỉ đọc) — dùng ở cả reducer lẫn tầng service để báo lỗi thân thiện trước khi ghi
// ---------------------------------------------------------------------------

export function checkTopupAmount(amount) {
  if (!Number.isInteger(amount) || amount < WALLET_LIMITS.minTopup) return 'TOPUP_BELOW_MINIMUM';
  if (amount > WALLET_LIMITS.maxTopup) return 'TOPUP_ABOVE_MAXIMUM';
  return null;
}

export function checkPayout(w, storeId, amount) {
  if (!Number.isInteger(amount) || amount < WALLET_LIMITS.minPayout) return 'PAYOUT_BELOW_MINIMUM';
  if (amount > WALLET_LIMITS.maxPayout) return 'PAYOUT_ABOVE_MAXIMUM';
  if (!w.banks[storeId]) return 'BANK_ACCOUNT_REQUIRED';
  const acc = getAccount(w, storeWalletId(storeId));
  if (acc.status === 'frozen') return 'WALLET_FROZEN';
  if (acc.available < amount) return 'INSUFFICIENT_FUNDS';
  return null;
}

/** Chuẩn hóa + kiểm tra tài khoản ngân hàng nhận tiền (khớp upsert_merchant_bank_account). */
export function normalizeBank({ bin, accountNumber, accountHolder }) {
  const bank = BANKS.find((b) => b.bin === bin);
  const number = String(accountNumber ?? '').replace(/\s/g, '');
  const holder = String(accountHolder ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toUpperCase().replace(/\s+/g, ' ').trim();
  if (!bank) return { error: 'INVALID_BANK' };
  if (!/^\d{6,19}$/.test(number)) return { error: 'INVALID_ACCOUNT_NUMBER' };
  if (!/^[A-Z ]{2,80}$/.test(holder)) return { error: 'INVALID_ACCOUNT_HOLDER' };
  return { bank: { bin: bank.bin, bankName: bank.name, accountNumber: number, accountHolder: holder } };
}

/** Đối soát: số dư mỗi ví phải bằng tổng biến động trong sổ cái (giống view wallet_reconciliation). */
export function reconcile(w) {
  const sums = {};
  for (const t of w.txns) {
    const x = (sums[t.walletId] ??= { available: 0, pending: 0 });
    x.available += t.dAvail;
    x.pending += t.dPending;
  }
  return Object.entries(w.accounts).every(([id, a]) => (sums[id]?.available ?? 0) === a.available && (sums[id]?.pending ?? 0) === a.pending);
}

/** Dựng ví cho dữ liệu mẫu / dữ liệu cũ chưa có ví: nạp mẫu cho khách, ký quỹ đơn đang chờ, đối soát đơn đã xong. */
export function buildWalletForOrders(s, seedTopup = 150000) {
  s.wallet = createEmptyWallet();
  const at = { at: 'Thứ Ba, 08:15', atIso: '' };
  if (seedTopup) post(s.wallet, { ...at, walletId: CUSTOMER_WALLET, type: 'topup', dAvail: seedTopup, key: 'bank:payos:SEED-NAP-001', note: 'Nạp qua VietQR · dữ liệu mẫu' });
  for (const o of [...s.orders].reverse()) {
    if (o.status === 'refunded') continue; // đơn cũ đã hoàn về nguồn thanh toán ban đầu, ngoài ví
    const money = orderMoney(o, s.commissionRate);
    Object.assign(o, { commissionRate: money.rate, fee: money.fee, net: money.net, pickupToAtPayment: o.pickupToAtPayment ?? o.pickupTo });
    const when = { at: o.placedAt, atIso: '' };
    escrowOrder(s, o, when);
    if (o.status === 'done') settleOrder(s, o, 'pickup', { at: o.closedAt ?? o.placedAt, atIso: '' });
  }
  return s.wallet;
}
