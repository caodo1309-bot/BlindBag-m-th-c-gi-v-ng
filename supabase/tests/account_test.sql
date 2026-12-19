-- Kiểm thử thiết bị nhận thông báo + Xóa vĩnh viễn tài khoản (chạy SAU wallet_test.sql, dùng lại t.ok / t.err).
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/00_local_supabase_stub.sql -f supabase/wallet_schema.sql \
--        -f supabase/account_deletion_rpc.sql -f supabase/tests/wallet_test.sql -f supabase/tests/account_test.sql
\set ON_ERROR_STOP 1
reset role;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000d'),  -- khách D: sẽ xóa tài khoản
  ('00000000-0000-0000-0000-00000000000e'),  -- khách E
  ('00000000-0000-0000-0000-00000000000f'),  -- khách F: Admin xóa trong Dashboard
  ('00000000-0000-0000-0000-0000000000ee');  -- chủ quán N
insert into public.profiles (id, full_name, role) values
  ('00000000-0000-0000-0000-00000000000d', 'Khách D', 'customer'),
  ('00000000-0000-0000-0000-00000000000e', 'Khách E', 'customer'),
  ('00000000-0000-0000-0000-00000000000f', 'Khách F', 'customer'),
  ('00000000-0000-0000-0000-0000000000ee', 'Chủ quán N', 'merchant');
insert into public.stores (id, owner_id, name) values
  ('00000000-0000-0000-0000-000000000502', '00000000-0000-0000-0000-0000000000ee', 'Quán cơm N');
insert into public.bags (id, store_id, name, price, quantity, pickup_start, pickup_end) values
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000502', 'Túi cơm', 45000, 5, now() - interval '1 hour', now() + interval '2 hours');

-- ---------- Không đăng nhập ----------
set role anon;
select t.err($$select public.delete_my_account('XOA')$$, 'permission denied', 'anon không gọi được delete_my_account');
select t.err($$select public.register_device('tok-anon-0000000000000000', 'ios')$$, 'permission denied', 'anon không đăng ký thiết bị');
reset role;

-- ---------- Đăng ký thiết bị ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', false);
select t.err($$select public.register_device('ngan', 'ios')$$, 'INVALID_DEVICE_TOKEN', 'token quá ngắn bị từ chối');
select t.err($$select public.register_device('fcm-token-D-0000000000000000', 'symbian')$$, 'INVALID_PLATFORM', 'nền tảng lạ bị từ chối');
select t.ok((select (public.register_device('fcm-token-D-0000000000000000', 'android') ->> 'registered')::boolean), 'D đăng ký token Android');
select t.ok((select (public.register_device('fcm-token-D-0000000000000000', 'android') ->> 'registered')::boolean), 'đăng ký lại cùng token → cập nhật, không trùng');
select t.ok((select public.register_device('apns-token-D-000000000000000', 'ios') is not null), 'D đăng ký thêm máy iOS');
select t.ok((select count(*) = 2 from public.user_devices), 'RLS: D thấy 2 thiết bị của mình');
select t.err($$insert into public.user_devices (user_id, device_token, platform) values ('00000000-0000-0000-0000-00000000000e', 'x-token-000000000000000000', 'ios')$$, 'permission denied', 'client không ghi thẳng bảng user_devices');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', false);
select t.ok((select count(*) = 0 from public.user_devices), 'RLS: E không thấy token của D');
select t.ok((select public.register_device('apns-token-D-000000000000000', 'ios') is not null), 'máy iOS đổi sang tài khoản E → token chuyển chủ');
select t.ok((select count(*) = 1 from public.user_devices), 'E giờ thấy 1 thiết bị');
reset role;

-- ---------- Nạp tiền cho D (service_role) ----------
set role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
select public.handle_bank_transfer('payos', 'FT-D-01', 45000, 'NAP ' || (select wallet_code from public.profiles where id = '00000000-0000-0000-0000-00000000000d'));
reset role;

select wallet_code as d_code from public.profiles where id = '00000000-0000-0000-0000-00000000000d' \gset

-- ---------- D thử xóa: bị chặn đúng lý do ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', false);
select t.err($$select public.delete_my_account('xoa nhe')$$, 'CONFIRMATION_REQUIRED', 'gõ sai chữ xác nhận → không xóa');
select t.err($$select public.delete_my_account('XOA')$$, 'WALLET_HAS_BALANCE', 'ví còn 45.000đ → chặn xóa');
select t.ok((select status = 'active' from public.wallets), 'lần xóa thất bại không để lại ví bị khóa (rollback)');
select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b2', 1, 'key-D-000001');
select t.ok((select available_balance = 0 from public.wallets), 'D dùng hết số dư đặt 1 túi');
select t.err($$select public.delete_my_account('XOA')$$, 'ACCOUNT_HAS_ACTIVE_ORDERS', 'còn đơn chờ nhận túi → chặn xóa');

-- ---------- Nhờ Shipper lấy hộ ----------
select t.ok((select public.set_order_pickup_method((select id from public.orders where idempotency_key = 'key-D-000001'), 'shipper') ->> 'pickup_method') = 'shipper', 'khách báo nhờ tài xế lấy hộ');
select t.err($$select public.set_order_pickup_method((select id from public.orders where idempotency_key = 'key-D-000001'), 'drone')$$, 'INVALID_PICKUP_METHOD', 'cách nhận lạ bị từ chối');

-- ---------- Chủ quán N: còn tiền ký quỹ → chặn ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ee","role":"authenticated"}', false);
select t.err($$select public.delete_my_account('XOA')$$, 'STORE_HAS_BALANCE', 'cửa hàng còn doanh thu chờ đối soát → chặn xóa');

select t.ok((select pickup_method = 'shipper' from public.orders where idempotency_key = 'key-D-000001'), 'đơn lưu pickup_method = shipper cho quán đối chiếu');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000e","role":"authenticated"}', false);
select t.err($$select public.set_order_pickup_method((select id from public.orders where idempotency_key = 'key-D-000001'), 'self')$$, 'ORDER_NOT_FOUND', 'khách khác không sửa được cách nhận của đơn');

-- ---------- D nhận túi → đơn đối soát xong → xóa được ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000d","role":"authenticated"}', false);
select public.confirm_order_pickup((select id from public.orders where idempotency_key = 'key-D-000001'));
select t.err($$select public.set_order_pickup_method((select id from public.orders where idempotency_key = 'key-D-000001'), 'self')$$, 'ORDER_NOT_PICKABLE', 'đơn đã nhận túi không đổi cách nhận được nữa');
select t.ok((select (public.delete_my_account(' xoa ') ->> 'deleted')::boolean), 'D xóa tài khoản thành công (chấp nhận "xoa" có khoảng trắng)');
select t.err($$select public.book_bag_with_wallet('00000000-0000-0000-0000-0000000000b2', 1, 'key-D-000002')$$, 'ACCOUNT_DELETED', 'JWT cũ còn hạn cũng không đặt túi được');
select t.err($$select public.register_device('fcm-token-D-0000000000000001', 'android')$$, 'ACCOUNT_DELETED', 'JWT cũ không đăng ký lại thiết bị');
select t.err($$select public.delete_my_account('XOA')$$, 'ACCOUNT_DELETED', 'xóa lần 2 → báo đã xóa');
reset role;

select t.ok((select full_name is null and wallet_code like 'deleted-%' and deleted_at is not null from public.profiles where id = '00000000-0000-0000-0000-00000000000d'), 'hồ sơ D đã ẩn danh');
select t.ok((select not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-00000000000d')), 'auth.users của D đã bị xóa');
select t.ok((select not exists (select 1 from public.user_devices where user_id = '00000000-0000-0000-0000-00000000000d')), 'token thiết bị của D đã bị xóa');
select t.ok((select exists (select 1 from public.user_devices where device_token = 'apns-token-D-000000000000000' and user_id = '00000000-0000-0000-0000-00000000000e')), 'token đã chuyển cho E vẫn còn');
select t.ok((select status = 'frozen' from public.wallets where owner_id = '00000000-0000-0000-0000-00000000000d'), 'ví D bị khóa');
select t.ok((select count(*) = 1 from public.orders where customer_id = '00000000-0000-0000-0000-00000000000d'), 'chứng từ đơn hàng vẫn giữ (trỏ tới hồ sơ ẩn danh)');

set role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', false);
select t.ok((select public.handle_bank_transfer('payos', 'FT-D-02', 50000, 'NAP ' || :'d_code') ->> 'result') = 'unmatched_wallet_code', 'chuyển khoản tới mã ví cũ → chờ đối soát thủ công, không cộng vào ví đã xóa');
reset role;

-- ---------- Chủ quán N: tiền đã đối soát nhưng chưa rút → vẫn chặn; rút xong & được duyệt → xóa được ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ee","role":"authenticated"}', false);
select t.err($$select public.delete_my_account('XOA')$$, 'STORE_HAS_BALANCE', 'cửa hàng còn tiền chưa rút → chặn xóa');
reset role;
-- Số dư quán N (38.250đ) dưới mức rút tối thiểu; giả lập kế toán chi trả bằng bút toán sổ cái hợp lệ.
select public._ledger_post((select id from public.wallets where store_id = '00000000-0000-0000-0000-000000000502'), 'payout_request',
  -(select available_balance from public.wallets where store_id = '00000000-0000-0000-0000-000000000502'), 0, 'test-payout-N-0001');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ee","role":"authenticated"}', false);
select t.ok((select (public.delete_my_account('XOA') ->> 'stores_closed')::int = 1), 'chủ quán N xóa tài khoản, 1 cửa hàng ngừng bán');
reset role;
select t.ok((select not is_active from public.bags where id = '00000000-0000-0000-0000-0000000000b2'), 'túi của quán N ngừng bán');
select t.ok((select status = 'frozen' from public.wallets where store_id = '00000000-0000-0000-0000-000000000502'), 'ví cửa hàng N bị khóa');

-- ---------- Admin xóa user trong Dashboard ----------
delete from auth.users where id = '00000000-0000-0000-0000-00000000000f';
select t.ok((select full_name is null and deleted_at is not null from public.profiles where id = '00000000-0000-0000-0000-00000000000f'), 'xóa auth user trực tiếp → hồ sơ tự ẩn danh');

-- ---------- Không phá vỡ sổ cái ----------
select t.ok((select bool_and(balanced) from public.wallet_reconciliation), 'sau khi xóa tài khoản: mọi ví vẫn khớp sổ cái');
