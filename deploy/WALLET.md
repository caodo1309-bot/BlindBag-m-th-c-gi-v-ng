# Ví BlindBag (In-App Wallet) — kiến trúc & triển khai

## Trạng thái hiện tại

| Phần | Ở đâu | Ghi chú |
|---|---|---|
| Backend tài chính (bảng, RLS, RPC) | `supabase/wallet_schema.sql` | Đã chạy thử trên PostgreSQL 16: 75 kiểm tra nghiệp vụ + thử tranh chấp song song (`supabase/tests/`). |
| Webhook nạp tiền / thanh toán VietQR | `supabase/functions/payos-webhook/index.ts` | Xác thực chữ ký PayOS rồi gọi `handle_bank_transfer`. |
| IPN thanh toán MoMo | `supabase/functions/momo-ipn/index.ts` | Xác thực chữ ký HMAC của MoMo rồi gọi `handle_momo_ipn`. |
| Giao diện + hook | `src/hooks/useWallet.js`, `CustomerWalletTab.jsx`, `TopUpSheet.jsx`, `CheckoutModal.jsx`, `MerchantWalletPanel.jsx` | Bản demo chạy trên **sổ cái cục bộ** `src/store/walletLedger.js` (localStorage), áp đúng các quy tắc của SQL. Không có tiền thật. |

Ứng dụng hiện **chưa có đăng nhập / Supabase**. Khi thêm Supabase Auth, chỉ cần thay thân các hàm trong `useWallet.js` bằng `supabase.rpc(...)` (bảng ánh xạ ở đầu file). Giao diện và mã lỗi (`src/utils/walletErrors.js`) giữ nguyên, vì RPC trả về cùng mã lỗi (`INSUFFICIENT_FUNDS`, `OUT_OF_STOCK`…).

## Nguyên tắc bất biến

1. **Client không bao giờ ghi số dư.** RLS chỉ cho `SELECT` dữ liệu của chính mình. `anon`/`authenticated` không có quyền `INSERT/UPDATE/DELETE` trên bảng ví, và không gọi được các hàm nội bộ `_*`.
2. **Mọi biến động số dư đi qua `_ledger_post`:** khóa dòng ví (`FOR UPDATE`), kiểm tra không âm, cập nhật số dư, ghi 1 dòng `wallet_transactions`, tất cả trong cùng transaction.
   - Trigger chặn mọi `UPDATE` số dư đi đường khác (kể cả superuser).
   - Sổ cái không sửa/xóa được.
3. **BIGINT đồng VNĐ.** Phí nền tảng làm tròn half-up đến đồng; quán nhận phần còn lại (`platform_fee + merchant_net = gross_amount` là ràng buộc CHECK).
4. **Idempotency:** `wallet_transactions.idempotency_key` UNIQUE.
   - Client tạo 1 khóa cho mỗi lần thao tác và giữ nguyên khi bấm lại.
   - Webhook dùng mã giao dịch ngân hàng làm khóa.
5. **Thứ tự khóa cố định** `bags → orders → wallets (theo id) → payout_requests`, để không deadlock.
6. **Ký quỹ (escrow):** doanh thu ròng của quán vào `pending_balance`, chỉ sang `available_balance` khi:
   - khách xác nhận nhận túi, hoặc
   - quá giờ nhận + 30 phút mà không có khiếu nại (`settle_due_orders`, chạy bằng pg_cron).

## Luồng tiền

| Sự kiện | Ví khách | Ví quán | Ví nền tảng |
|---|---|---|---|
| Nạp tiền (webhook) | available + (`topup`) | | |
| Đặt túi bằng Ví | available − (`order_payment`) | pending + net (`order_escrow`) | pending + phí (`commission_escrow`) |
| Đặt túi bằng VietQR / MoMo (webhook khớp số tiền) | | pending + net | pending + phí |
| Quán hủy / báo hết suất | available + 100% (`order_refund`) | pending − net (`pending_reversal`) | pending − phí (`commission_reversal`) |
| Khách nhận túi / quá giờ 30 phút | | pending → available (`order_settlement`) | pending → available (`commission_settlement`) |
| Quán tạo lệnh rút (≥ 100.000đ) | | available − (`payout_request`) | |
| Admin từ chối lệnh rút | | available + (`payout_reversal`) | |

Thanh toán VietQR / MoMo sai số tiền, hoặc cho đơn đã hết hạn giữ chỗ, sẽ được **cộng vào ví khách** để không mất tiền.

## Triển khai lên Supabase

1. Supabase Dashboard → SQL Editor → chạy toàn bộ `supabase/wallet_schema.sql`.
   - File chạy lại được.
   - Nếu dự án đã có `profiles/stores/bags/orders`, file chỉ thêm cột còn thiếu.
   - Sau đó chạy `supabase/account_deletion_rpc.sql` → `supabase/schema_nationwide.sql` →
     `supabase/merchant_bags_upgrade.sql` (đúng thứ tự này: `wallet_schema.sql` thu hồi quyền gọi mọi hàm rồi cấp
     lại danh sách của nó, nên các file sau phải chạy sau; chạy lại nationwide thì chạy lại cả file cuối).
2. Database → Extensions → bật **pg_cron**, rồi chạy 2 lệnh `cron.schedule` ở cuối `wallet_schema.sql` và lệnh
   `cron.schedule('blindbag-reset-recurring-bags', '5 17 * * *', …)` ở cuối `merchant_bags_upgrade.sql`
   (00:05 giờ Việt Nam, đặt lại số túi cho túi "Lặp lại mỗi ngày").
3. Edge Function:

   ```bash
   supabase secrets set PAYOS_CHECKSUM_KEY=<Checksum Key trong PayOS>
   ```

   ```bash
   supabase functions deploy payos-webhook --no-verify-jwt
   ```

   Sau đó khai báo URL webhook trong PayOS: `https://<project-ref>.supabase.co/functions/v1/payos-webhook`.
   MoMo (cần tài khoản doanh nghiệp MoMo):

   ```bash
   supabase secrets set MOMO_PARTNER_CODE=<...> MOMO_ACCESS_KEY=<...> MOMO_SECRET_KEY=<...>
   ```

   ```bash
   supabase functions deploy momo-ipn --no-verify-jwt
   ```

   Khi tạo giao dịch MoMo ở phía server: `orderId = "BB<order_no>"` (lấy từ `create_momo_order`), `amount = gross_amount`, `ipnUrl = https://<project-ref>.supabase.co/functions/v1/momo-ipn`.
4. Cấp quyền Admin cho tài khoản vận hành (chỉ làm trong SQL Editor):

   ```sql
   update profiles set role = 'admin' where id = '<uuid>';
   ```

5. Đối soát hằng ngày: `select * from wallet_reconciliation where not balanced;` phải trả về 0 dòng.

**Không** đưa `service_role` key, `PAYOS_CHECKSUM_KEY` hay `PAYOS_API_KEY` vào code frontend hoặc file `.env` được commit.

## Kiểm thử SQL cục bộ

```bash
createdb wallet_test
```

```bash
psql -d wallet_test -v ON_ERROR_STOP=1 -f supabase/tests/00_local_supabase_stub.sql -f supabase/wallet_schema.sql -f supabase/account_deletion_rpc.sql -f supabase/schema_nationwide.sql -f supabase/merchant_bags_upgrade.sql -f supabase/tests/wallet_test.sql -f supabase/tests/account_test.sql -f supabase/tests/nationwide_test.sql -f supabase/tests/merchant_bags_test.sql
```

`00_local_supabase_stub.sql` chỉ giả lập role và `auth.uid()` của Supabase để chạy trên PostgreSQL thường. Không chạy file này trên Supabase thật.

## Lưu ý pháp lý

Ví khách được thiết kế dạng **số dư trả trước nội bộ**: chỉ dùng để thanh toán và nhận hoàn tiền trong BlindBag, không rút ra tiền mặt, có trần số dư (`max_wallet_balance`).

Trước khi vận hành với tiền thật, cần tư vấn pháp lý về quy định trung gian thanh toán / ví điện tử tại Việt Nam, và về việc dùng tài khoản thu hộ của PayOS hoặc ngân hàng đối tác.
