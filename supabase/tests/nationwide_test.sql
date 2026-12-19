-- Kiểm thử mở rộng toàn quốc (chạy SAU wallet_test.sql + account_test.sql, dùng lại t.ok / t.err):
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/00_local_supabase_stub.sql -f supabase/wallet_schema.sql \
--        -f supabase/account_deletion_rpc.sql -f supabase/schema_nationwide.sql \
--        -f supabase/tests/wallet_test.sql -f supabase/tests/account_test.sql -f supabase/tests/nationwide_test.sql
\set ON_ERROR_STOP 1
reset role;

select t.ok((select count(*) = 34 from public.vn_provinces), '34 tỉnh/thành sau sáp nhập 01/07/2025');
select t.ok(abs(public._haversine_km(10.7769, 106.7009, 21.0285, 105.8542) - 1140) < 15, 'Haversine TP.HCM → Hà Nội ≈ 1.140 km');
select t.ok(public._haversine_km(16.0544, 108.2022, 16.0544, 108.2022) = 0, 'Haversine cùng điểm = 0');

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000a2');
insert into public.profiles (id, full_name, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'Chủ quán HN', 'merchant'),
  ('00000000-0000-0000-0000-0000000000a2', 'Admin', 'admin');
insert into public.stores (id, owner_id, name, province_code, district_name, ward_name, address_detail, lat, lng) values
  ('00000000-0000-0000-0000-000000000a01', '00000000-0000-0000-0000-0000000000a1', 'Tiệm bánh Phố Cổ', '01', 'Hoàn Kiếm', 'Phường Hoàn Kiếm', '25 Hàng Bài', 21.02225, 105.85260),
  ('00000000-0000-0000-0000-000000000a02', '00000000-0000-0000-0000-0000000000a1', 'Cà phê Hồ Tây',   '01', 'Tây Hồ',    'Phường Tây Hồ',    '10 Quảng An', 21.06000, 105.82600),
  ('00000000-0000-0000-0000-000000000a03', '00000000-0000-0000-0000-0000000000a1', 'Bếp Hàn Thị',     '48', 'Hải Châu',  'Phường Hải Châu',  '120 Bạch Đằng', 16.07170, 108.22440);
select t.ok((select province_name = 'Thành phố Hà Nội' from public.stores where id = '00000000-0000-0000-0000-000000000a01'), 'trigger tự điền province_name theo mã');
select t.err($$insert into public.stores (owner_id, name, province_code, lat, lng) values ('00000000-0000-0000-0000-0000000000a1', 'X', '01', 105.85, 21.02)$$, 'stores_vn_coord_chk', 'chặn tọa độ nhập ngược (lng, lat)');
select t.err($$insert into public.stores (owner_id, name, province_code) values ('00000000-0000-0000-0000-0000000000a1', 'X', '99')$$, 'foreign key', 'chặn mã tỉnh không tồn tại');

-- Giờ Việt Nam hôm nay: khung tối 19:30–21:30 (bánh), 17:00–18:30 (cà phê), 19:00–21:00 (cơm), cộng thêm 1 ngày để luôn > now().
insert into public.bags (id, store_id, name, category, price, quantity, pickup_start, pickup_end) values
  ('00000000-0000-0000-0000-00000000ab01', '00000000-0000-0000-0000-000000000a01', 'Túi bánh mì & croissant', 'bakery', 45000, 3,
     ((current_date + 1) + time '19:30') at time zone 'Asia/Ho_Chi_Minh', ((current_date + 1) + time '21:30') at time zone 'Asia/Ho_Chi_Minh'),
  ('00000000-0000-0000-0000-00000000ab02', '00000000-0000-0000-0000-000000000a02', 'Túi bánh & cà phê', 'drink', 39000, 2,
     ((current_date + 1) + time '17:00') at time zone 'Asia/Ho_Chi_Minh', ((current_date + 1) + time '18:30') at time zone 'Asia/Ho_Chi_Minh'),
  ('00000000-0000-0000-0000-00000000ab03', '00000000-0000-0000-0000-000000000a03', 'Túi cơm Hàn', 'meal', 49000, 2,
     ((current_date + 1) + time '19:00') at time zone 'Asia/Ho_Chi_Minh', ((current_date + 1) + time '21:00') at time zone 'Asia/Ho_Chi_Minh'),
  ('00000000-0000-0000-0000-00000000ab04', '00000000-0000-0000-0000-000000000a01', 'Túi đã hết', 'bakery', 30000, 0,
     ((current_date + 1) + time '19:30') at time zone 'Asia/Ho_Chi_Minh', ((current_date + 1) + time '21:30') at time zone 'Asia/Ho_Chi_Minh'),
  ('00000000-0000-0000-0000-00000000ab05', '00000000-0000-0000-0000-000000000a01', 'Túi tạm ẩn', 'bakery', 30000, 5,
     ((current_date + 1) + time '19:30') at time zone 'Asia/Ho_Chi_Minh', ((current_date + 1) + time '21:30') at time zone 'Asia/Ho_Chi_Minh');
update public.bags set is_active = false where id = '00000000-0000-0000-0000-00000000ab05';
select t.err($$update public.bags set category = 'pizza' where id = '00000000-0000-0000-0000-00000000ab01'$$, 'bags_category_chk', 'loại túi ngoài danh mục bị chặn');

-- ---------- get_nearby_bags (gọi bằng anon: không cần đăng nhập vẫn tìm được túi) ----------
set role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', false);
select t.ok((select count(*) = 1 from public.get_nearby_bags(21.0285, 105.8542, 2)), 'Gần tôi 2 km ở Hoàn Kiếm: chỉ Phố Cổ (bỏ túi hết hàng & túi ẩn)');
select t.ok((select count(*) = 2 from public.get_nearby_bags(21.0285, 105.8542, 10)), 'Gần tôi 10 km: thêm quán Tây Hồ');
select t.ok((select bool_and(distance_km is not null) and min(distance_km) < 1 from public.get_nearby_bags(21.0285, 105.8542, 10)), 'có distance_km, gần trước');
select t.ok((select array_agg(store_name order by distance_km) = array['Tiệm bánh Phố Cổ', 'Cà phê Hồ Tây'] from public.get_nearby_bags(21.0285, 105.8542, 10)), 'sắp xếp theo khoảng cách');
select t.ok((select count(*) = 0 from public.get_nearby_bags(10.7769, 106.7009, 5)), 'đứng ở TP.HCM không thấy quán Hà Nội trong 5 km');
select t.ok((select count(*) = 2 and bool_and(distance_km is null) from public.get_nearby_bags(filter_province_code => '01')), 'chọn tỉnh Hà Nội, không GPS: 2 túi, không có khoảng cách');
select t.ok((select count(*) = 2 and min(distance_km) between 550 and 650 from public.get_nearby_bags(16.0544, 108.2022, 5, '01')), 'đang ở Đà Nẵng xem Hà Nội: không áp bán kính, vẫn có khoảng cách');
select t.ok((select count(*) = 1 from public.get_nearby_bags(filter_province_code => '01', filter_district_name => 'Tây Hồ')), 'lọc khu vực Tây Hồ');
select t.ok((select count(*) = 1 from public.get_nearby_bags(filter_province_code => '01', filter_category => 'drink')), 'lọc loại Cà phê & Đồ uống');
select t.ok((select count(*) = 2 from public.get_nearby_bags(filter_province_code => '01', filter_category => 'all')), 'category all = không lọc');
select t.ok((select count(*) = 1 and min(bag_name) = 'Túi bánh & cà phê' from public.get_nearby_bags(filter_province_code => '01', filter_time_slot => 'afternoon')), 'khung 16–18h (giờ VN): túi 17:00–18:30');
select t.ok((select count(*) = 2 from public.get_nearby_bags(filter_province_code => '01', filter_time_slot => 'evening')), 'khung 18–20h: cả hai túi giao nhau');
select t.ok((select count(*) = 1 from public.get_nearby_bags(filter_province_code => '01', filter_time_slot => 'late')), 'khung 20–22h: túi 19:30–21:30');
select t.ok((select count(*) = 1 and max(total_count) = 2 from public.get_nearby_bags(filter_province_code => '01', p_limit => 1)), 'phân trang: 1 dòng, total_count = 2');
select t.ok((select count(*) = 1 from public.get_nearby_bags(filter_province_code => '01', p_limit => 1, p_offset => 1)), 'trang 2');
select t.ok((select count(*) = 0 from public.get_nearby_bags(filter_province_code => '08')), 'tỉnh chưa có quán → rỗng (màn "BlindBag sắp có mặt")');
select t.err($$select * from public.get_nearby_bags()$$, 'LOCATION_REQUIRED', 'thiếu cả tọa độ lẫn tỉnh');
select t.err($$select * from public.get_nearby_bags(21.0, null)$$, 'INVALID_LOCATION', 'thiếu kinh độ');
select t.err($$select * from public.get_nearby_bags(48.85, 2.35)$$, 'INVALID_LOCATION', 'tọa độ ngoài Việt Nam');
select t.err($$select * from public.get_nearby_bags(filter_province_code => '99')$$, 'INVALID_PROVINCE', 'mã tỉnh sai');
select t.err($$select * from public.get_nearby_bags(filter_province_code => '01', filter_time_slot => 'night')$$, 'INVALID_TIME_SLOT', 'khung giờ sai');
select t.err($$select * from public.get_nearby_bags(filter_province_code => '01', filter_category => 'pizza')$$, 'INVALID_CATEGORY', 'loại túi sai');
select t.ok((select count(*) <= 50 from public.get_nearby_bags(filter_province_code => '01', p_limit => 100000)), 'p_limit bị chặn tối đa 50');

-- ---------- Danh sách chờ mở khu vực ----------
select t.ok((select (public.join_area_waitlist('08', 'Hà Giang', 22.823, 104.984, '0901 234 567') ->> 'already')::boolean = false), 'anon đăng ký chờ khu vực');
select t.ok((select (public.join_area_waitlist('08', 'Hà Giang', null, null, '+84901234567') ->> 'already')::boolean), 'cùng số (dạng +84) → không trùng');
select t.ok((select (public.join_area_waitlist('08', null, null, null, 'Ban@Example.com') ->> 'ok')::boolean), 'đăng ký bằng email');
select t.err($$select public.join_area_waitlist('08', null, null, null, '12345')$$, 'INVALID_CONTACT', 'liên hệ sai định dạng');
select t.err($$select public.join_area_waitlist('99', null, null, null, '0901234567')$$, 'INVALID_PROVINCE', 'tỉnh sai');
select t.err($$select public.join_area_waitlist('08', null, 21.0, null, '0901234567')$$, 'INVALID_LOCATION', 'tọa độ thiếu một nửa');
select t.err($$select * from public.area_waitlist$$, 'permission denied', 'anon không đọc được danh sách chờ');
select t.err($$insert into public.area_waitlist (province_code, contact) values ('08', '0901234567')$$, 'permission denied', 'anon không ghi thẳng bảng');

-- ---------- Đơn đăng ký đối tác ----------
select t.ok((select (public.submit_merchant_application('Tiệm bánh Mây', 'bakery', 'Chị Mây', '0912 345 678', '46', 'Thuận Hóa', 'Phường Thuận Hóa', '12 Lê Lợi', 16.4637, 107.5909) ->> 'ok')::boolean), 'anon gửi đơn đối tác ở Huế');
select t.err($$select public.submit_merchant_application('Tiệm', 'bakery', 'Chị Mây', '012345', '46', null, 'Phường A', '12 Lê Lợi')$$, 'INVALID_PHONE', 'số điện thoại sai');
select t.err($$select public.submit_merchant_application('T', 'bakery', 'Chị Mây', '0912345678', '46', null, 'Phường A', '12 Lê Lợi')$$, 'MISSING_FIELDS', 'thiếu tên quán');
select t.err($$select public.submit_merchant_application('Tiệm', 'pizza', 'Chị Mây', '0912345678', '46', null, 'Phường A', '12 Lê Lợi')$$, 'merchant_applications_category_check', 'loại quán sai');
select public.submit_merchant_application('Tiệm bánh Mây', 'bakery', 'Chị Mây', '0912345678', '46', null, 'Phường Thuận Hóa', '12 Lê Lợi');
select public.submit_merchant_application('Tiệm bánh Mây', 'bakery', 'Chị Mây', '0912345678', '46', null, 'Phường Thuận Hóa', '12 Lê Lợi');
select t.err($$select public.submit_merchant_application('Tiệm bánh Mây', 'bakery', 'Chị Mây', '0912345678', '46', null, 'Phường Thuận Hóa', '12 Lê Lợi')$$, 'TOO_MANY_REQUESTS', 'quá 3 đơn / số / 24 giờ');
select t.err($$select * from public.merchant_applications$$, 'permission denied', 'anon không đọc được đơn đăng ký');
reset role;

-- ---------- Admin / khách thường ----------
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', false);
select t.ok((select count(*) = 0 from public.merchant_applications), 'RLS: chủ quán thường không thấy đơn của người khác');
select t.ok((select count(*) = 0 from public.area_waitlist_summary), 'RLS: khách thường không thấy tổng hợp danh sách chờ');
select t.ok((select count(*) = 34 from public.vn_provinces), 'ai cũng đọc được danh mục tỉnh');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}', false);
select t.ok((select count(*) = 3 and min(province_name) = 'Thành phố Huế' from public.merchant_applications), 'Admin xem đơn đăng ký (province_name tự điền)');
select t.ok((select waiting = 1 from public.area_waitlist_summary where province_code = '08' and district_name = 'Hà Giang'), 'Admin xem nhu cầu theo khu vực');
reset role;

-- ---------- Hiệu năng: 20.000 quán / 20.000 túi rải khắp Việt Nam ----------
insert into public.stores (owner_id, name, province_code, district_name, lat, lng)
select '00000000-0000-0000-0000-0000000000a1', 'Quán thử ' || g, p.code, 'Khu ' || (g % 7),
       least(greatest(p.center_lat + (random() - 0.5) * 0.6, 8), 23.5), least(greatest(p.center_lng + (random() - 0.5) * 0.6, 102), 117.5)
from generate_series(1, 20000) g
join lateral (select * from public.vn_provinces order by code offset (g % 34) limit 1) p on true;
insert into public.bags (store_id, name, category, price, quantity, pickup_start, pickup_end)
select s.id, 'Túi thử', (array['bakery', 'drink', 'meal', 'fresh'])[1 + (abs(hashtext(s.id::text)) % 4)], 40000, 3,
       now() + interval '1 hour', now() + interval '3 hours'
from public.stores s where s.name like 'Quán thử %';
analyze public.stores; analyze public.bags;

do $$
declare t0 timestamptz; ms numeric; n int;
begin
  t0 := clock_timestamp();
  for i in 1..20 loop
    select count(*) into n from public.get_nearby_bags(21.0285, 105.8542, 5, p_limit => 20);
  end loop;
  ms := extract(epoch from clock_timestamp() - t0) * 1000 / 20;
  raise notice 'INFO get_nearby_bags "Gần tôi 5 km" trên 20k quán: % ms/lần', round(ms, 2);
  perform t.ok(ms < 50, 'Gần tôi 5 km trên 20.000 quán < 50 ms/lần');
  t0 := clock_timestamp();
  for i in 1..20 loop
    select count(*) into n from public.get_nearby_bags(filter_province_code => '79', filter_category => 'meal', p_limit => 20);
  end loop;
  ms := extract(epoch from clock_timestamp() - t0) * 1000 / 20;
  raise notice 'INFO get_nearby_bags theo tỉnh trên 20k quán: % ms/lần', round(ms, 2);
  perform t.ok(ms < 100, 'Lọc theo tỉnh trên 20.000 quán < 100 ms/lần');
end $$;

-- Kế hoạch truy vấn "Gần tôi" dùng chỉ mục GiST point(lng, lat) thay vì quét cả bảng stores.
do $$
declare plan text := '';
begin
  set local enable_seqscan = on;
  for plan in execute $q$explain select id from public.stores s
    where s.lat is not null and point(s.lng, s.lat) <@ box(point(105.80, 20.98), point(105.90, 21.07))$q$ loop
    exit when plan like '%stores_geo_gist_idx%';
  end loop;
  perform t.ok(plan like '%stores_geo_gist_idx%', 'truy vấn khung bao dùng chỉ mục stores_geo_gist_idx');
end $$;
