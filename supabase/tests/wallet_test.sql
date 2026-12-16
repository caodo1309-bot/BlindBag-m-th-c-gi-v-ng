-- Kiểm thử nghiệp vụ Ví BlindBag trên PostgreSQL cục bộ (xem deploy/WALLET.md, mục "Kiểm thử SQL").
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/00_local_supabase_stub.sql -f supabase/wallet_schema.sql -f supabase/tests/wallet_test.sql
-- In "PASS …" cho mỗi kiểm tra; bất kỳ kiểm tra nào sai sẽ dừng với "FAIL …".
\set ON_ERROR_STOP 1
set client_min_messages = notice;

create schema if not exists t;
grant usage on schema t to public;

create or replace function t.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'FAIL %', p_msg; end if;
  raise notice 'PASS %', p_msg;
end $$;

-- Chạy câu lệnh với quyền hiện tại, kỳ vọng lỗi có thông điệp chứa p_expect.
create or replace function t.err(p_sql text, p_expect text, p_msg text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FAIL % (không có lỗi, kỳ vọng %)', p_msg, p_expect;
exception
  when others then
    if sqlerrm like 'FAIL %' then raise; end if;
    if position(p_expect in sqlerrm) = 0 then raise exception 'FAIL % (lỗi "%", kỳ vọng "%")', p_msg, sqlerrm, p_expect; end if;
    raise notice 'PASS % → %', p_msg, sqlerrm;
end $$;
grant execute on all functions in schema t to public;

-- ---------- Dữ liệu mẫu (superuser) ----------
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'), -- khách A
  ('00000000-0000-0000-0000-00000000000b'), -- khách B
  ('00000000-0000-0000-0000-0000000000cc'), -- chủ quán M
  ('00000000-0000-0000-0000-0000000000ad'); -- admin
insert into public.profiles (id, full_name, role) values
  ('00000000-0000-0000-0000-00000000000a', 'Khách A', 'customer'),
  ('00000000-0000-0000-0000-00000000000b', 'Khách B', 'customer'),
  ('00000000-0000-0000-0000-0000000000cc', 'Chủ quán M', 'merchant'),
  ('00000000-0000-0000-0000-0000000000ad', 'Admin', 'admin');
insert into public.stores (id, owner_id, name, commission_bps) values
  ('00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-0000000000cc', 'Tiệm bánh Mây', 1500);
insert into public.bags (id, store_id, name, price, original_price, quantity, pickup_start, pickup_end) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000501', 'Túi bánh ngọt', 45000, 150000, 3, now() - interval '1 hour', now() + interval '2 hours');

select t.ok((select count(*) = 4 from public.wallets where kind = 'customer'), 'mỗi profile tự có 1 ví khách, số dư 0');
select t.ok((select count(*) = 1 from public.wallets where kind = 'platform'), 'có đúng 1 ví nền tảng');
select t.ok((select bool_and(wallet_code ~ '^[2-9A-HJ-NP-Z]{8}$') from public.profiles), 'mã ví định danh 8 ký tự không nhầm lẫn');

-- ---------- Phiên khách A ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', false);

select t.ok((select count(*) = 1 from public.wallets), 'RLS: khách A chỉ thấy đúng ví của mình');
select t.err($$select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 1, 'key-A-000001')$$, 'INSUFFICIENT_FUNDS', 'ví 0đ không đặt được túi');
select t.err($$update public.wallets set available_balance = 999999999$$, 'permission denied', 'client không UPDATE được số dư');
select t.err($$insert into public.wallet_transactions (wallet_id, type, available_delta, available_after, pending_after, idempotency_key) select id, 'topup', 1000000, 1000000, 0, 'hack-0001' from public.wallets$$, 'permission denied', 'client không INSERT được sổ cái');
select t.err($$delete from public.wallet_transactions$$, 'permission denied', 'client không DELETE được sổ cái');
select t.err($$update public.profiles set role = 'admin'$$, 'permission denied', 'client không tự nâng quyền admin');
select t.err($$select public._ledger_post((select id from public.wallets limit 1), 'topup', 1000000, 0, 'hack-0002')$$, 'permission denied', 'client không gọi được hàm nội bộ _ledger_post');
select t.err($$select public.handle_bank_transfer('payos', 'fake-1', 500000, 'NAP AAAAAAAA')$$, 'permission denied', 'client không giả webhook nạp tiền được');
select t.err($$select public.request_merchant_payout('00000000-0000-0000-0000-000000000501', 100000, 'payout-hack-01')$$, 'NOT_STORE_OWNER', 'khách không rút tiền của quán');

-- ---------- Webhook nạp tiền (service_role) ----------
reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
set role service_role;
select t.ok((select public.handle_bank_transfer('payos', 'FT001', 200000,
  'NAP ' || (select wallet_code from public.profiles where id = '00000000-0000-0000-0000-00000000000a') || ' chuyen tien') ->> 'result') = 'topup_credited', 'webhook PayOS nạp 200.000đ vào ví A');
select t.ok((select public.handle_bank_transfer('payos', 'FT001', 200000,
  'NAP ' || (select wallet_code from public.profiles where id = '00000000-0000-0000-0000-00000000000a')) ->> 'replayed')::boolean, 'webhook bắn lại cùng mã giao dịch → không cộng lần 2');
select t.ok((select public.handle_bank_transfer('payos', 'FT002', 50000, 'chuyen khoan linh tinh') ->> 'result') = 'unmatched_description', 'nội dung không định danh → chờ đối soát thủ công');
reset role;
select t.ok((select available_balance = 200000 from public.wallets where owner_id = '00000000-0000-0000-0000-00000000000a'), 'số dư A = 200.000đ sau nạp');

-- ---------- Đặt túi bằng ví ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', false);
select t.ok((select (public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 2, 'key-A-000002') ->> 'available_balance')::bigint = 110000), 'đặt 2 túi 45.000đ → còn 110.000đ');
select t.ok((select (public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 2, 'key-A-000002') ->> 'replayed')::boolean), 'gọi lại cùng idempotency key → trả đơn cũ');
select t.ok((select available_balance = 110000 from public.wallets), 'gọi lại không trừ tiền lần 2');
select t.ok((select count(*) = 1 from public.orders), 'gọi lại không tạo đơn thứ 2');
select t.ok((select status = 'paid_pending_pickup' and settlement_status = 'escrow' and platform_fee = 13500 and merchant_net = 76500 from public.orders), 'đơn paid_pending_pickup, phí 15% = 13.500đ, quán nhận 76.500đ');
select t.err($$select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 2, 'key-A-000003')$$, 'OUT_OF_STOCK', 'chỉ còn 1 túi → không đặt được 2');
select t.err($$select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 1, 'abc')$$, 'INVALID_IDEMPOTENCY_KEY', 'khóa idempotency quá ngắn bị từ chối');
select t.err($$select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 0, 'key-A-000004')$$, 'INVALID_QUANTITY', 'số lượng 0 bị từ chối');

-- Khách B dùng lại khóa của A → bị chặn
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', false);
select t.err($$select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 2, 'key-A-000002')$$, 'IDEMPOTENCY_KEY_REUSED', 'khóa của người khác không trả về đơn của họ');
select t.ok((select count(*) = 0 from public.orders), 'RLS: khách B không thấy đơn của A');

-- ---------- Ví cửa hàng: ký quỹ ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000cc","role":"authenticated"}', false);
select t.ok((select pending_balance = 76500 and available_balance = 0 from public.wallets where kind = 'merchant'), 'quán: 76.500đ vào pending (chờ giao túi), available = 0');
select t.ok((select count(*) = 2 and count(*) filter (where owner_id = '00000000-0000-0000-0000-00000000000a') = 0 from public.wallets), 'RLS: chủ quán thấy ví quán + ví cá nhân, không thấy ví khách A');

-- Quán báo hết suất → hoàn 100% tự động
select t.ok((select (public.report_bag_sold_out('00000000-0000-0000-0000-0000000000b1') ->> 'refunded_amount')::bigint = 90000), 'báo hết suất → hoàn 90.000đ');
select t.ok((select pending_balance = 0 from public.wallets where kind = 'merchant'), 'đảo ký quỹ: pending quán về 0 (pending_reversal)');
reset role;
select t.ok((select available_balance = 200000 from public.wallets where owner_id = '00000000-0000-0000-0000-00000000000a'), 'khách A nhận lại đủ 200.000đ (order_refund)');
select t.ok((select status = 'refunded' and settlement_status = 'reversed' from public.orders), 'đơn chuyển refunded / reversed');
select t.ok((select pending_balance = 0 and available_balance = 0 from public.wallets where kind = 'platform'), 'phí nền tảng của đơn hoàn cũng được hủy');

-- ---------- Nhận túi → đối soát ----------
update public.bags set quantity = 10 where id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', false);
select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 3, 'key-A-000010');
select t.ok((select public.confirm_order_pickup((select id from public.orders where idempotency_key = 'key-A-000010')) ->> 'status') = 'picked_up', 'khách xác nhận nhận túi');
select t.ok((select (public.confirm_order_pickup((select id from public.orders where idempotency_key = 'key-A-000010')) ->> 'replayed')::boolean), 'xác nhận lần 2 không đối soát lại');
reset role;
select t.ok((select available_balance = 114750 and pending_balance = 0 from public.wallets where kind = 'merchant'), 'đối soát: 114.750đ (135.000 − 15%) chuyển pending → available');
select t.ok((select available_balance = 20250 from public.wallets where kind = 'platform'), 'nền tảng ghi nhận phí 20.250đ');
select t.ok((select count(*) = 1 from public.wallet_transactions where type = 'order_settlement'), 'có đúng 1 bút toán order_settlement');

-- Quán không thể hoàn đơn đã đối soát
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000cc","role":"authenticated"}', false);
select t.err($$select public.merchant_refund_order((select id from public.orders where idempotency_key = 'key-A-000010'))$$, 'ORDER_NOT_REFUNDABLE', 'không hoàn đơn đã giao & đối soát');

-- ---------- Rút tiền ----------
select t.err($$select public.request_merchant_payout('00000000-0000-0000-0000-000000000501', 99000, 'payout-0000001')$$, 'PAYOUT_BELOW_MINIMUM', 'rút dưới 100.000đ bị chặn');
select t.err($$select public.request_merchant_payout('00000000-0000-0000-0000-000000000501', 100000, 'payout-0000001')$$, 'BANK_ACCOUNT_REQUIRED', 'chưa cài ngân hàng → không rút');
select t.err($$select public.upsert_merchant_bank_account('00000000-0000-0000-0000-000000000501', '970436', 'Vietcombank', '12ab', 'NGUYEN VAN A')$$, 'INVALID_ACCOUNT_NUMBER', 'số tài khoản sai định dạng');
select t.ok((select account_holder = 'NGUYEN VAN A' from public.upsert_merchant_bank_account('00000000-0000-0000-0000-000000000501', '970436', 'Vietcombank', '0071 0012 3456 7', '  nguyen   van a ')), 'lưu ngân hàng, chuẩn hóa tên chủ TK');
select t.err($$select public.request_merchant_payout('00000000-0000-0000-0000-000000000501', 200000, 'payout-0000001')$$, 'INSUFFICIENT_FUNDS', 'rút quá số dư khả dụng bị chặn');
select t.ok((select (public.request_merchant_payout('00000000-0000-0000-0000-000000000501', 100000, 'payout-0000001') ->> 'available_balance')::bigint = 14750), 'tạo lệnh rút 100.000đ → trừ ngay available còn 14.750đ');
select t.ok((select (public.request_merchant_payout('00000000-0000-0000-0000-000000000501', 100000, 'payout-0000001') ->> 'replayed')::boolean), 'bấm gửi lệnh 2 lần → chỉ 1 lệnh');
select t.err($$select public.admin_review_payout((select id from public.payout_requests limit 1), false, 'test')$$, 'ADMIN_ONLY', 'chủ quán không tự duyệt lệnh rút');

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', false);
select t.ok((select public.admin_review_payout((select id from public.payout_requests limit 1), false, 'Sai tên chủ tài khoản') ->> 'status') = 'rejected', 'admin từ chối lệnh rút');
select t.ok((select available_balance = 114750 from public.wallets where kind = 'merchant'), 'từ chối → hoàn lại available 114.750đ (payout_reversal)');
select t.ok((select (public.admin_review_payout((select id from public.payout_requests limit 1), false, 'lại') ->> 'replayed')::boolean), 'duyệt lại lệnh đã xử lý → không hoàn lần 2');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000cc","role":"authenticated"}', false);
select public.request_merchant_payout('00000000-0000-0000-0000-000000000501', 114750, 'payout-0000002');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}', false);
select t.err($$select public.admin_review_payout((select id from public.payout_requests where idempotency_key = 'payout-0000002'), true)$$, 'BANK_REFERENCE_REQUIRED', 'duyệt chi phải có mã giao dịch ngân hàng');
select t.ok((select public.admin_review_payout((select id from public.payout_requests where idempotency_key = 'payout-0000002'), true, null, 'FT26350123456') ->> 'status') = 'paid', 'admin duyệt chi lệnh rút');
reset role;
select t.ok((select available_balance = 0 from public.wallets where kind = 'merchant'), 'đã rút hết, available quán = 0');

-- ---------- Tự đối soát khi quá giờ nhận ----------
set role service_role;
select public.handle_bank_transfer('payos', 'FT003', 100000, 'NAP ' || (select wallet_code from public.profiles where id = '00000000-0000-0000-0000-00000000000a'));
reset role;
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', false);
select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 1, 'key-A-000020');
select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b1', 1, 'key-A-000021');
select public.open_order_dispute((select id from public.orders where idempotency_key = 'key-A-000021'), 'Quán không giao túi');
reset role;
update public.orders set pickup_end = now() - interval '31 minutes' where idempotency_key in ('key-A-000020', 'key-A-000021');
select t.ok(public.settle_due_orders() = 1, 'cron đối soát 1 đơn quá giờ (đơn đang khiếu nại được giữ lại)');
select t.ok((select status = 'expired' and settlement_status = 'settled' from public.orders where idempotency_key = 'key-A-000020'), 'đơn quá giờ → expired / settled');
select t.ok((select settlement_status = 'escrow' from public.orders where idempotency_key = 'key-A-000021'), 'đơn khiếu nại vẫn ở escrow');
select t.ok(public.settle_due_orders() = 0, 'chạy cron lần 2 không đối soát lặp');

-- ---------- Chuyển khoản trực tiếp VietQR ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', false);
select public.create_vietqr_order('00000000-0000-0000-0000-0000000000b1', 1, 'key-B-qr0001');
select public.create_vietqr_order('00000000-0000-0000-0000-0000000000b1', 1, 'key-B-qr0002');
reset role;
select t.ok((select count(*) = 2 from public.orders where status = 'awaiting_payment'), 'VietQR: 2 đơn đang giữ túi chờ chuyển khoản');
set role service_role;
select t.ok((select public.handle_bank_transfer('payos', 'FT100', 45000, 'BB' || (select order_no from public.orders where idempotency_key = 'key-B-qr0001') || ' thanh toan') ->> 'result') = 'order_paid', 'webhook đúng số tiền → đơn đã thanh toán');
select t.ok((select public.handle_bank_transfer('payos', 'FT101', 40000, 'BB' || (select order_no from public.orders where idempotency_key = 'key-B-qr0002')) ->> 'result') = 'order_mismatch_credited_to_wallet', 'chuyển thiếu tiền → cộng vào ví khách, không mất tiền');
reset role;
select t.ok((select status = 'paid_pending_pickup' and settlement_status = 'escrow' from public.orders where idempotency_key = 'key-B-qr0001'), 'đơn VietQR vào escrow cho quán');
select t.ok((select available_balance = 40000 from public.wallets where owner_id = '00000000-0000-0000-0000-00000000000b'), 'ví B nhận 40.000đ chuyển thiếu');
update public.orders set payment_due_at = now() - interval '1 minute' where idempotency_key = 'key-B-qr0002';
select t.ok(public.release_expired_vietqr_holds() = 1, 'nhả túi của đơn VietQR quá hạn');

-- ---------- Ví MoMo ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', false);
select public.create_momo_order('00000000-0000-0000-0000-0000000000b1', 1, 'key-B-momo01');
select public.create_momo_order('00000000-0000-0000-0000-0000000000b1', 1, 'key-B-momo02');
select t.err($$select public.handle_momo_ipn(1, 45000, 'MM-hack', 0)$$, 'permission denied', 'client không giả IPN MoMo được');
reset role;
select t.ok((select payment_method = 'momo' and status = 'awaiting_payment' from public.orders where idempotency_key = 'key-B-momo01'), 'MoMo: đơn giữ túi chờ thanh toán');
set role service_role;
select t.ok((select public.handle_momo_ipn((select order_no from public.orders where idempotency_key = 'key-B-momo01'), 45000, 'MM-0001', 0) ->> 'result') = 'order_paid', 'IPN MoMo thành công → đơn đã thanh toán');
select t.ok((select (public.handle_momo_ipn((select order_no from public.orders where idempotency_key = 'key-B-momo01'), 45000, 'MM-0001', 0) ->> 'replayed')::boolean), 'IPN MoMo bắn lại → không ghi lần 2');
select t.ok((select public.handle_momo_ipn((select order_no from public.orders where idempotency_key = 'key-B-momo02'), 45000, 'MM-0002', 1006) ->> 'result') = 'payment_failed', 'IPN MoMo thất bại (khách hủy) → không ghi tiền');
reset role;
select t.ok((select status = 'paid_pending_pickup' and settlement_status = 'escrow' from public.orders where idempotency_key = 'key-B-momo01'), 'đơn MoMo vào escrow cho quán');
select t.ok((select status = 'awaiting_payment' from public.orders where idempotency_key = 'key-B-momo02'), 'đơn MoMo thất bại vẫn chờ, sẽ được nhả khi hết hạn');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000cc","role":"authenticated"}', false);
select t.ok((select (public.merchant_refund_order((select id from public.orders where idempotency_key = 'key-B-momo01')) ->> 'status') = 'refunded'), 'quán hủy đơn MoMo → hoàn 100% về Ví BlindBag');
reset role;
select t.ok((select available_balance = 85000 from public.wallets where owner_id = '00000000-0000-0000-0000-00000000000b'), 'ví B: 40.000đ + 45.000đ hoàn từ đơn MoMo');

-- ---------- Bảo vệ ở tầng DB (kể cả superuser) ----------
select t.err($$update public.wallets set available_balance = available_balance + 1 where kind = 'platform'$$, 'DIRECT_BALANCE_UPDATE_FORBIDDEN', 'UPDATE số dư trực tiếp bị trigger chặn');
select t.err($$delete from public.wallet_transactions where id = 1$$, 'LEDGER_IMMUTABLE', 'sổ cái không xóa được');
select t.err($$update public.wallet_transactions set available_delta = 1 where id = 1$$, 'LEDGER_IMMUTABLE', 'sổ cái không sửa được');
select t.err($$insert into public.wallets (kind, store_id, available_balance) values ('merchant', '00000000-0000-0000-0000-000000000501', 1000)$$, 'WALLET_MUST_START_AT_ZERO', 'không tạo ví có sẵn tiền');

-- ---------- Đối soát toàn hệ thống ----------
select t.ok((select bool_and(balanced) from public.wallet_reconciliation), 'mọi ví: số dư = tổng biến động sổ cái');
select t.ok((select sum(available_delta + pending_delta) from public.wallet_transactions where type in ('order_payment', 'order_escrow', 'commission_escrow') and order_id in (select id from public.orders where payment_method = 'wallet')) = 0, 'thanh toán bằng ví cân bằng: khách − = quán + nền tảng');
