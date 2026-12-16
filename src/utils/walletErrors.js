import { WALLET_LIMITS } from '../store/walletLedger.js';
import { formatVnd } from './timeAndFormat.js';

/**
 * Mã lỗi dùng chung giữa RPC PostgreSQL (raise exception message = '<MÃ>') và bản demo cục bộ.
 * Khi nối Supabase: `const { error } = await supabase.rpc(...)` → walletErrorMessage(error.message, error.details).
 */
const MESSAGES = {
  NETWORK: 'Mạng đang gián đoạn nên chưa gửi được yêu cầu. Kiểm tra Wi-Fi/4G rồi bấm lại — bạn sẽ không bị trừ tiền hai lần.',
  TIMEOUT: 'Máy chủ phản hồi chậm. Bấm lại để kiểm tra — giao dịch có mã chống lặp nên không bị trừ tiền hai lần.',
  NOT_AUTHENTICATED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  INSUFFICIENT_FUNDS: 'Số dư không đủ để thực hiện giao dịch.',
  WALLET_FROZEN: 'Ví đang bị tạm khóa. Vui lòng liên hệ hỗ trợ BlindBag.',
  WALLET_LIMIT_EXCEEDED: `Số dư ví tối đa ${formatVnd(WALLET_LIMITS.maxBalance)}. Vui lòng nạp số tiền nhỏ hơn.`,
  OUT_OF_STOCK: 'Túi vừa hết hoặc không còn đủ số lượng bạn chọn. Hãy giảm số lượng hoặc chọn túi khác.',
  BAG_NOT_AVAILABLE: 'Suất túi này hiện không mở bán.',
  BAG_NOT_FOUND: 'Không tìm thấy suất túi này.',
  INVALID_QUANTITY: 'Số lượng túi không hợp lệ.',
  TOPUP_BELOW_MINIMUM: `Số tiền nạp tối thiểu ${formatVnd(WALLET_LIMITS.minTopup)}.`,
  TOPUP_ABOVE_MAXIMUM: `Mỗi lần nạp tối đa ${formatVnd(WALLET_LIMITS.maxTopup)}.`,
  PAYOUT_BELOW_MINIMUM: `Số tiền rút tối thiểu ${formatVnd(WALLET_LIMITS.minPayout)}.`,
  PAYOUT_ABOVE_MAXIMUM: `Mỗi lệnh rút tối đa ${formatVnd(WALLET_LIMITS.maxPayout)}.`,
  BANK_ACCOUNT_REQUIRED: 'Cần cài đặt tài khoản ngân hàng nhận tiền trước khi rút.',
  INVALID_BANK: 'Vui lòng chọn ngân hàng nhận tiền.',
  INVALID_ACCOUNT_NUMBER: 'Số tài khoản gồm 6–19 chữ số.',
  INVALID_ACCOUNT_HOLDER: 'Tên chủ tài khoản chỉ gồm chữ cái và khoảng trắng (2–80 ký tự), giống trên thẻ ngân hàng.',
  ORDER_NOT_REFUNDABLE: 'Đơn đã giao túi và đối soát cho quán nên không thể hoàn tiền.',
  NOT_STORE_OWNER: 'Bạn không có quyền quản lý ví của cửa hàng này.',
  ADMIN_ONLY: 'Chỉ quản trị viên BlindBag mới thực hiện được thao tác này.',
  IDEMPOTENCY_KEY_REUSED: 'Yêu cầu không hợp lệ. Vui lòng tải lại trang và thử lại.',
};

export function walletErrorMessage(code, detail) {
  if (code === 'INSUFFICIENT_FUNDS' && detail?.shortfall > 0) {
    return `Số dư không đủ: còn thiếu ${formatVnd(detail.shortfall)}. Nạp thêm vào ví hoặc chọn chuyển khoản VietQR.`;
  }
  return MESSAGES[code] ?? 'Có lỗi xảy ra, giao dịch chưa được thực hiện. Vui lòng thử lại.';
}

export class WalletError extends Error {
  constructor(code, detail) {
    super(walletErrorMessage(code, detail));
    this.code = code;
    this.detail = detail;
  }
}

/** Khóa idempotency cho MỘT thao tác của người dùng (giữ nguyên khi bấm lại sau lỗi mạng). */
export function newIdempotencyKey(prefix) {
  const rand = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}
