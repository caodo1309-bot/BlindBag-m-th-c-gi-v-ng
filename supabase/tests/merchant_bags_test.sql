-- Kiểm thử Quản lý sản phẩm & thiết lập giá (chạy SAU nationwide_test.sql, dùng lại t.ok / t.err):
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/00_local_supabase_stub.sql -f supabase/wallet_schema.sql \
--        -f supabase/account_deletion_rpc.sql -f supabase/schema_nationwide.sql -f supabase/merchant_bags_upgrade.sql \
--        -f supabase/tests/wallet_test.sql -f supabase/tests/account_test.sql -f supabase/tests/nationwide_test.sql \
--        -f supabase/tests/merchant_bags_test.sql
\set ON_ERROR_STOP 1
reset role;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000c1'),  -- chủ quán M (cửa hàng S)
  ('00000000-0000-0000-0000-0000000000c2'),  -- chủ quán X (cửa hàng T)
  ('00000000-0000-0000-0000-0000000000c3');  -- khách C
insert into public.profiles (id, full_name, role) values
  ('00000000-0000-0000-0000-0000000000c1', 'Chủ quán M', 'merchant'),
  ('00000000-0000-0000-0000-0000000000c2', 'Chủ quán X', 'merchant'),
  ('00000000-0000-0000-0000-0000000000c3', 'Khách C', 'customer');
insert into public.stores (id, owner_id, name, province_code, district_name, lat, lng) values
  ('5a000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'Tiệm bánh M', '31', 'Ngô Quyền', 20.8561, 106.6822),
  ('5a000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-0000000000c2', 'Quán X',      '31', 'Lê Chân',   20.8449, 106.6881);

-- ---------- Ràng buộc bảng ----------
select t.ok((select count(*) = 1 from storage.buckets where id = 'bag-images' and public and file_size_limit = 1048576), 'bucket bag-images: công khai, giới hạn 1 MB');
insert into public.bags (id, store_id, name, category, price, original_price, quantity, pickup_start, pickup_end) values
  ('5b000000-0000-4000-8000-000000000001', '5a000000-0000-4000-8000-000000000001', 'Túi bánh M', 'bakery', 45000, 150000, 3, now() + interval '1 hour', now() + interval '3 hours');
select t.ok((select sale_price = 45000 from public.bags where id = '5b000000-0000-4000-8000-000000000001'), 'sale_price tự bằng price');
select t.err($$update public.bags set sale_price = 1000 where id = '5b000000-0000-4000-8000-000000000001'$$, 'sale_price', 'không ghi tay được sale_price (cột sinh)');
select t.err($$update public.bags set original_price = 45000 where id = '5b000000-0000-4000-8000-000000000001'$$, 'bags_discount_chk', 'giá gốc phải lớn hơn giá giờ vàng');
select t.err($$update public.bags set quantity = -1 where id = '5b000000-0000-4000-8000-000000000001'$$, 'quantity', 'tồn kho không âm');
select t.err($$update public.bags set price = 0 where id = '5b000000-0000-4000-8000-000000000001'$$, 'check constraint', 'giá giờ vàng > 0');
select t.err($$update public.bags set allergen_tags = '{vegan,dairy}' where id = '5b000000-0000-4000-8000-000000000001'$$, 'bags_allergen_tags_chk', 'thuần chay không đi cùng chứa sữa');
select t.err($$update public.bags set allergen_tags = '{pizza}' where id = '5b000000-0000-4000-8000-000000000001'$$, 'bags_allergen_tags_chk', 'tag dị ứng ngoài danh mục');
select t.err($$update public.bags set image_url = 'https://evil.example/a.jpg' where id = '5b000000-0000-4000-8000-000000000001'$$, 'bags_image_url_chk', 'ảnh ngoài bucket bag-images bị chặn');
with u as (update public.bags set image_url = 'sample:bakery:b' where id = '5b000000-0000-4000-8000-000000000001' returning 1) select t.ok(count(*) = 1, 'ảnh mẫu hợp lệ') from u;
select t.err($$update public.bags set category = 'pizza' where id = '5b000000-0000-4000-8000-000000000001'$$, 'bags_category_chk', 'danh mục ngoài 6 loại');
with u as (update public.bags set category = 'grocery' where id = '5b000000-0000-4000-8000-000000000001' returning 1) select t.ok(count(*) = 1, 'danh mục mới "Đồ tươi sống siêu thị"') from u;
select t.err($$update public.bags set daily_default_quantity = 0 where id = '5b000000-0000-4000-8000-000000000001'$$, 'bags_daily_qty_chk', 'số túi mặc định ≥ 1');

-- ---------- RPC chủ quán ----------
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', null, 100000, 40000, 5, null, '19:00', '21:00')$$, 'permission denied', 'anon không tạo được túi');
select t.err($$select public.reset_recurring_bags()$$, 'permission denied', 'anon không chạy được reset_recurring_bags');
reset role;

set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', false);
create temp table ids (k text primary key, id uuid);
grant all on ids to authenticated;
insert into ids select 'nho', (public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, '  Túi Nhỏ cuối ngày  ', 'bakery',
  'Bánh mì que, croissant, bánh ngọt còn lại trong ngày', '{gluten,dairy,dairy}', 'Có thể lẫn hạt', 'sample:bakery:a',
  90000, 29000, 6, null, '19:00', '21:00') ->> 'id')::uuid;
select t.ok((select name = 'Túi Nhỏ cuối ngày' and quantity = 6 and daily_default_quantity = 6 and sale_price = 29000 and is_active and is_recurring
                    and allergen_tags = '{dairy,gluten}' and pickup_from_time = '19:00' and pickup_to_time = '21:00'
             from public.bags where id = (select id from ids where k = 'nho')), 'tạo túi: cắt khoảng trắng, tồn kho = số mặc định, tag gộp trùng');
-- Nhân bản = tạo mới từ túi cũ với giá khác (Túi Gia Đình).
insert into ids select 'gd', (public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi Gia Đình', 'bakery',
  'Gấp đôi phần bánh, đủ cho 3–4 người', '{gluten,dairy}', '', 'sample:bakery:b', 180000, 59000, 3, '18:00', '19:00', '21:00', false) ->> 'id')::uuid;
select t.ok((select count(*) = 2 from public.bags where store_id = '5a000000-0000-4000-8000-000000000001' and name like 'Túi %cuối ngày' or name = 'Túi Gia Đình'), 'nhân bản tạo túi thứ hai với giá khác');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', null, 40000, 40000, 5, null, '19:00', '21:00')$$, 'SALE_PRICE_NOT_BELOW_ORIGINAL', 'giá giờ vàng = giá gốc bị chặn');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', null, 40000, 4000, 5, null, '19:00', '21:00')$$, 'INVALID_SALE_PRICE', 'giá giờ vàng dưới 5.000đ');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', null, 100000, 40000, 5, null, '21:00', '19:00')$$, 'INVALID_PICKUP_WINDOW', 'giờ nhận kết thúc trước giờ bắt đầu');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', null, 100000, 40000, 5, '20:00', '19:00', '21:00')$$, 'INVALID_SALE_OPEN', 'giờ mở bán sau giờ nhận');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'ngắn', '{}', '', null, 100000, 40000, 5, null, '19:00', '21:00')$$, 'INVALID_DESCRIPTION', 'mô tả quá ngắn');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', null, 100000, 40000, 0, null, '19:00', '21:00')$$, 'INVALID_QUANTITY', 'số túi mỗi ngày ≥ 1');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'Bánh ngọt cuối ngày', '{vegan,egg}', '', null, 100000, 40000, 5, null, '19:00', '21:00')$$, 'bags_allergen_tags_chk', 'RPC: thuần chay + trứng bị chặn');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi A', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', 'https://abc.supabase.co/storage/v1/object/public/bag-images/5a000000-0000-4000-8000-000000000002/anhquanx01.webp', 100000, 40000, 5, null, '19:00', '21:00')$$, 'INVALID_IMAGE', 'không dùng ảnh trong thư mục quán khác');
select t.ok((select (public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi có ảnh thật', 'bakery', 'Bánh ngọt cuối ngày của tiệm', '{}', '', 'https://abc.supabase.co/storage/v1/object/public/bag-images/5a000000-0000-4000-8000-000000000001/anhtuibanh01.webp', 100000, 40000, 5, null, '19:00', '21:00') ->> 'ok')::boolean), 'ảnh thật trong thư mục của quán mình');
select t.ok((select (public.merchant_set_bag_active((select id from ids where k = 'gd'), false) ->> 'is_active')::boolean = false), 'tắt mở bán Túi Gia Đình');
select t.ok((select (public.merchant_adjust_bag_quantity((select id from ids where k = 'nho'), 1) ->> 'quantity')::int = 7), '+1 tồn kho');
select t.ok((select (public.merchant_adjust_bag_quantity((select id from ids where k = 'nho'), -50) ->> 'quantity')::int = 0), 'giảm quá tay → về 0, không âm');
select t.ok((select (public.merchant_adjust_bag_quantity((select id from ids where k = 'nho'), 6) ->> 'quantity')::int = 6), 'mở lại 6 túi');
select t.err($$select public.merchant_adjust_bag_quantity((select id from ids where k = 'nho'), 0)$$, 'INVALID_QUANTITY', 'delta 0 bị từ chối');

-- ---------- Quán khác không đụng được túi của M ----------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', false);
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', null, 'Túi lạ', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', null, 100000, 40000, 5, null, '19:00', '21:00')$$, 'NOT_STORE_OWNER', 'X không tạo túi cho quán M');
select t.err($$select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000002', (select id from ids where k = 'nho'), 'Túi lạ', 'bakery', 'Bánh ngọt cuối ngày', '{}', '', null, 100000, 40000, 5, null, '19:00', '21:00')$$, 'BAG_NOT_FOUND', 'X không sửa túi của M qua quán mình');
select t.err($$select public.merchant_set_bag_active((select id from ids where k = 'nho'), false)$$, 'NOT_STORE_OWNER', 'X không tắt được túi của M');
select t.err($$select public.merchant_adjust_bag_quantity((select id from ids where k = 'nho'), 5)$$, 'NOT_STORE_OWNER', 'X không đổi tồn kho của M');
select t.err($$update public.bags set price = 1000 where id = (select id from ids where k = 'nho')$$, 'permission denied', 'client không ghi thẳng bảng bags');
select t.err($$select public.reset_recurring_bags()$$, 'permission denied', 'chủ quán không chạy được reset_recurring_bags');
reset role;

-- ---------- Sửa giá / giờ: đơn đang chờ giữ giá cũ, giờ nhận chỉ được gia hạn ----------
insert into public.orders (customer_id, store_id, bag_id, quantity, unit_price, gross_amount, commission_bps, platform_fee, merchant_net,
                           payment_method, status, pickup_end, idempotency_key)
select '00000000-0000-0000-0000-0000000000c3', store_id, id, 1, price, price, 1500, 4350, price - 4350, 'wallet', 'paid_pending_pickup', pickup_end, 'mb-test-1'
from public.bags where id = (select id from ids where k = 'nho');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', false);
select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', (select id from ids where k = 'nho'), 'Túi Nhỏ cuối ngày', 'bakery',
  'Bánh mì que, croissant, bánh ngọt còn lại trong ngày', '{gluten,dairy}', '', 'sample:bakery:a', 90000, 35000, 6, null, '19:00', '22:00');
reset role;
select t.ok((select unit_price = 29000 from public.orders where idempotency_key = 'mb-test-1'), 'đổi giá không ảnh hưởng đơn đã thanh toán');
select t.ok((select o.pickup_end = b.pickup_end and b.sale_price = 35000 from public.orders o join public.bags b on b.id = o.bag_id where o.idempotency_key = 'mb-test-1'), 'gia hạn giờ nhận → đơn đang chờ đi theo');
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', false);
select public.merchant_upsert_bag('5a000000-0000-4000-8000-000000000001', (select id from ids where k = 'nho'), 'Túi Nhỏ cuối ngày', 'bakery',
  'Bánh mì que, croissant, bánh ngọt còn lại trong ngày', '{gluten,dairy}', '', 'sample:bakery:a', 90000, 35000, 6, null, '19:00', '20:00');
reset role;
select t.ok((select o.pickup_end > b.pickup_end from public.orders o join public.bags b on b.id = o.bag_id where o.idempotency_key = 'mb-test-1'), 'rút ngắn giờ nhận → đơn đã đặt giữ hạn cũ (không đối soát sớm)');

-- ---------- Khách tìm túi: ẩn túi tắt / chưa tới giờ mở bán; có ảnh, mô tả, tag ----------
update public.bags set pickup_start = now() + interval '1 hour', pickup_end = now() + interval '3 hours'
 where store_id = '5a000000-0000-4000-8000-000000000001';
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select t.ok((select count(*) = 0 from public.get_nearby_bags(filter_province_code => '31', filter_district_name => 'Ngô Quyền') where bag_name = 'Túi Gia Đình'), 'túi tạm tắt không hiện cho khách');
select t.ok((select image_url = 'sample:bakery:a' and allergen_tags = '{dairy,gluten}' and description like 'Bánh mì que%' and sale_price = 35000
             from public.get_nearby_bags(filter_province_code => '31', filter_district_name => 'Ngô Quyền') where bag_name = 'Túi Nhỏ cuối ngày'), 'get_nearby_bags trả ảnh, mô tả, tag dị ứng, sale_price');
select t.ok((select count(*) = 1 from public.get_nearby_bags(filter_province_code => '31', filter_district_name => 'Ngô Quyền', filter_category => 'grocery')), 'lọc danh mục mới grocery');
reset role;
update public.bags set is_active = true, sale_open_time = '23:59', pickup_from_time = '23:59', pickup_to_time = null,
       pickup_start = ((now() at time zone 'Asia/Ho_Chi_Minh')::date + 1 + time '23:59') at time zone 'Asia/Ho_Chi_Minh',
       pickup_end = ((now() at time zone 'Asia/Ho_Chi_Minh')::date + 2) at time zone 'Asia/Ho_Chi_Minh'
 where id = (select id from ids where k = 'gd');
set role anon;
select t.ok((select count(*) = 0 from public.get_nearby_bags(filter_province_code => '31', filter_district_name => 'Ngô Quyền') where bag_name = 'Túi Gia Đình'), 'chưa tới giờ mở bán → chưa hiện');
reset role;
update public.bags set sale_open_time = null where id = (select id from ids where k = 'gd');
set role anon;
select t.ok((select count(*) = 1 from public.get_nearby_bags(filter_province_code => '31', filter_district_name => 'Ngô Quyền') where bag_name = 'Túi Gia Đình'), 'không hẹn giờ mở bán → hiện ngay');
reset role;

-- ---------- Sang ngày mới (pg_cron) ----------
update public.bags set last_reset_on = current_date - 3, quantity = 0, pickup_from_time = '19:00', pickup_to_time = '21:00'
 where store_id = '5a000000-0000-4000-8000-000000000001';
update public.bags set quantity = 2 where id = (select id from ids where k = 'gd'); -- không lặp lại, còn 2 túi hôm qua
update public.bags set is_active = false where name = 'Túi có ảnh thật';
select public.reset_recurring_bags();
select t.ok((select quantity = 6 and (pickup_start at time zone 'Asia/Ho_Chi_Minh')::date = (now() at time zone 'Asia/Ho_Chi_Minh')::date
             from public.bags where id = (select id from ids where k = 'nho')), 'túi lặp lại về 6 túi, khung nhận chuyển sang hôm nay');
select t.ok((select quantity = 0 from public.bags where id = (select id from ids where k = 'gd')), 'túi không lặp lại về 0');
select t.ok((select quantity = 0 from public.bags where name = 'Túi có ảnh thật'), 'túi đang tắt không tự mở lại');
select t.ok((select public.reset_recurring_bags() = 0), 'chạy lại trong cùng ngày không đổi gì (idempotent)');

-- ---------- Storage: chủ quán chỉ ghi vào thư mục cửa hàng mình ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', false);
insert into storage.objects (bucket_id, name, owner) values ('bag-images', '5a000000-0000-4000-8000-000000000001/anhtuibanh01.webp', '00000000-0000-0000-0000-0000000000c1');
select t.ok((select count(*) = 1 from storage.objects where bucket_id = 'bag-images'), 'M tải ảnh vào thư mục quán mình');
select t.err($$insert into storage.objects (bucket_id, name) values ('bag-images', '5a000000-0000-4000-8000-000000000002/anhlay0001.webp')$$, 'row-level security', 'M không ghi vào thư mục quán X');
select t.err($$insert into storage.objects (bucket_id, name) values ('bag-images', '5a000000-0000-4000-8000-000000000001/../x.webp')$$, 'row-level security', 'đường dẫn lạ bị chặn');
select t.err($$insert into storage.objects (bucket_id, name) values ('bag-images', '5a000000-0000-4000-8000-000000000001/script01.svg')$$, 'row-level security', 'đuôi file không phải ảnh bị chặn');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', false);
with u as (update storage.objects set name = name where bucket_id = 'bag-images' returning 1) select t.ok(count(*) = 0, 'X không sửa được ảnh của M') from u;
with u as (delete from storage.objects where bucket_id = 'bag-images' returning 1) select t.ok(count(*) = 0, 'X không xóa được ảnh của M') from u;
select t.err($$insert into storage.objects (bucket_id, name) values ('bag-images', '5a000000-0000-4000-8000-000000000001/anhgiamao1.webp')$$, 'row-level security', 'X không ghi vào thư mục của M');
reset role;
set role anon;
select t.err($$insert into storage.objects (bucket_id, name) values ('bag-images', '5a000000-0000-4000-8000-000000000001/anhanon001.webp')$$, 'row-level security', 'anon không tải ảnh lên được');
reset role;
