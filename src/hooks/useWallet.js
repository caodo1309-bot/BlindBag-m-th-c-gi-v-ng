// Hook Ví BlindBag cho cả Khách hàng và Cửa hàng.
//
// Component KHÔNG tự cộng/trừ số dư: mọi thao tác đi qua các hàm bên dưới, mỗi hàm tương ứng 1 RPC
// trong supabase/wallet_schema.sql và đều:
//   1. đi qua "vòng mạng" (bản demo mô phỏng độ trễ; mất mạng → lỗi NETWORK, KHÔNG ghi gì),
//   2. kiểm tra lại trên state MỚI NHẤT (getState) để báo lỗi thân thiện: thiếu số dư, hết túi…,
//   3. gửi kèm khóa idempotency do component giữ cố định cho một lần thao tác → bấm lại / mạng lag
//      không bao giờ trừ tiền hai lần (reducer bỏ qua khóa đã dùng, giống UNIQUE trong PostgreSQL).
//
// Bảng ánh xạ khi chuyển sang Supabase (thay thân hàm bằng supabase.rpc, giữ nguyên giao diện hook):
//   bookBag(payment='wallet')  → rpc('book_bag_with_wallet', { p_bag_id, p_quantity, p_idempotency_key })
//   bookBag(payment='vietqr')  → rpc('create_vietqr_order', …)  (đơn xác nhận qua webhook handle_bank_transfer)
//   bookBag(payment='momo')    → rpc('create_momo_order', …) → chuyển sang payUrl MoMo (đơn xác nhận qua IPN handle_momo_ipn)
//   simulateTopupWebhook       → không có ở client thật: Edge Function payos-webhook gọi handle_bank_transfer
//   saveBankAccount            → rpc('upsert_merchant_bank_account', …)
//   requestPayout              → rpc('request_merchant_payout', …)
//   reviewPayout               → rpc('admin_review_payout', …)   (chỉ tài khoản admin)
//   số dư / lịch sử            → select từ wallets, wallet_transactions, payout_requests (RLS chỉ trả dữ liệu của mình)
import { useCallback, useEffect, useRef, useState } from 'react';
import { findBag } from '../store/selectors.js';
import { bagStatus } from '../utils/bagStatus.js';
import {
  CUSTOMER_WALLET, WALLET_LIMITS, checkPayout, checkTopupAmount, getAccount, normalizeBank, storeWalletId,
} from '../store/walletLedger.js';
import { WalletError } from '../utils/walletErrors.js';
import { useBlindBagStore } from './useBlindBagStore.js';

const LATENCY_MS = 450;

/** Một lượt gọi RPC giả lập: kiểm tra kết nối trước và sau độ trễ, như request thật có thể rớt giữa chừng. */
async function roundTrip() {
  const offline = () => typeof navigator !== 'undefined' && navigator.onLine === false;
  if (offline()) throw new WalletError('NETWORK');
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
  if (offline()) throw new WalletError('NETWORK');
}

// ---------- Selector (thuần) ----------
export const selectCustomerWallet = (state) => ({
  ...getAccount(state.wallet, CUSTOMER_WALLET),
  code: state.wallet.walletCode,
});
export const selectWalletTxns = (state, walletId) => state.wallet.txns.filter((t) => t.walletId === walletId);
export const selectStoreWallet = (state, storeId) => ({
  ...getAccount(state.wallet, storeWalletId(storeId)),
  bank: state.wallet.banks[storeId] ?? null,
  payouts: state.wallet.payouts.filter((p) => p.storeId === storeId),
  txns: selectWalletTxns(state, storeWalletId(storeId)),
});

export function useWallet() {
  const { state, actions, getState } = useBlindBagStore();
  const [busy, setBusy] = useState(null); // tên thao tác đang chạy → nút hiện "Đang xử lý…" và bị khóa
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const run = useCallback(async (name, op) => {
    setBusy(name);
    try {
      await roundTrip();
      return op(getState());
    } finally {
      if (alive.current) setBusy(null);
    }
  }, [getState]);

  /** Đặt giữ chỗ. payment: 'wallet' (trừ số dư ví) | 'momo' | 'vietqr' (cổng ngoài, xác nhận giả lập trong demo). */
  const bookBag = useCallback(({ bagId, qty, payment, idemKey }) => run('book', (s) => {
    const done = s.orders.find((o) => o.idemKey === idemKey);
    if (done) return { orderId: done.id, replayed: true };
    const bag = findBag(s, bagId);
    if (!bag || bagStatus(bag, s) !== 'available') throw new WalletError('BAG_NOT_AVAILABLE');
    if (!Number.isInteger(qty) || qty < 1) throw new WalletError('INVALID_QUANTITY');
    if (qty > bag.qty) throw new WalletError('OUT_OF_STOCK');
    const gross = bag.price * qty;
    if (payment === 'wallet') {
      const acc = getAccount(s.wallet, CUSTOMER_WALLET);
      if (acc.status === 'frozen') throw new WalletError('WALLET_FROZEN');
      if (acc.available < gross) throw new WalletError('INSUFFICIENT_FUNDS', { shortfall: gross - acc.available });
    }
    const orderId = `BB-${s.orderSeq + 1}`;
    actions.placeOrder({ bagId, qty, payment, orderId, idemKey });
    return { orderId, gross, replayed: false };
  }), [run, actions]);

  /**
   * Mô phỏng webhook PayOS báo "đã nhận tiền" cho lần nạp `ref`. Gọi lại cùng `ref` (webhook bắn lại) → không cộng lần 2.
   * Trên hệ thống thật, client KHÔNG có quyền gọi bước này.
   */
  const simulateTopupWebhook = useCallback(({ amount, ref }) => run('topup', (s) => {
    if (s.wallet.txns.some((t) => t.key === `bank:payos:${ref}`)) return { replayed: true };
    const err = checkTopupAmount(amount);
    if (err) throw new WalletError(err);
    if (getAccount(s.wallet, CUSTOMER_WALLET).available + amount > WALLET_LIMITS.maxBalance) throw new WalletError('WALLET_LIMIT_EXCEEDED');
    actions.walletTopup(amount, ref);
    return { replayed: false };
  }), [run, actions]);

  const saveBankAccount = useCallback((storeId, form) => run('bank', () => {
    const { bank, error } = normalizeBank(form);
    if (error) throw new WalletError(error);
    actions.saveBankAccount(storeId, bank);
    return bank;
  }), [run, actions]);

  const requestPayout = useCallback(({ storeId, amount, key }) => run('payout', (s) => {
    const done = s.wallet.payouts.find((p) => p.key === key);
    if (done) return { payoutId: done.id, replayed: true };
    const err = checkPayout(s.wallet, storeId, amount);
    if (err) throw new WalletError(err);
    actions.requestPayout(storeId, amount, key);
    return { payoutId: `RT${s.wallet.payoutSeq + 1}`, replayed: false };
  }), [run, actions]);

  /** Bảng điều khiển Admin (giả lập trong demo): duyệt đã chuyển khoản / từ chối và hoàn số dư. */
  const reviewPayout = useCallback(({ payoutId, approve, note, bankRef }) => run(`review:${payoutId}`, () => {
    actions.reviewPayout(payoutId, { approve, note, bankRef });
  }), [run, actions]);

  return {
    busy,
    customer: selectCustomerWallet(state),
    customerTxns: selectWalletTxns(state, CUSTOMER_WALLET),
    storeWallet: (storeId) => selectStoreWallet(state, storeId),
    bookBag,
    simulateTopupWebhook,
    saveBankAccount,
    requestPayout,
    reviewPayout,
  };
}
