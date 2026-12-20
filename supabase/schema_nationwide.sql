-- =====================================================================================================
-- BlindBag – Ẩm thực giờ vàng · MỞ RỘNG TOÀN QUỐC (34 tỉnh, thành phố)
-- Thứ tự chạy trên Supabase (SQL Editor):  wallet_schema.sql → account_deletion_rpc.sql → schema_nationwide.sql
--   (wallet_schema.sql thu hồi EXECUTE của mọi hàm rồi cấp lại danh sách của nó, nên file này phải chạy SAU CÙNG;
--    chạy lại nhiều lần vẫn an toàn — mọi lệnh đều idempotent.)
--
-- Đơn vị hành chính: từ 01/07/2025 Việt Nam còn 34 tỉnh/thành và chính quyền 2 cấp (tỉnh → phường/xã/đặc khu).
--   · province_code: mã tỉnh 2 chữ số (bảng vn_provinces) — đối chiếu lại với danh mục chính thức trước khi chạy thật.
--   · district_name / district_code: "khu vực" quen gọi (quận/huyện/thị xã cũ) — KHÔNG bắt buộc, giúp lọc & tìm đường.
--   · ward_name + address_detail: phường/xã + số nhà, tên đường.
--
-- Khoảng cách: KHÔNG cần PostGIS. Dùng hàm Haversine (_haversine_km) + lọc khung bao (bounding box) qua
--   chỉ mục GiST trên kiểu point có sẵn của PostgreSQL → chỉ tính Haversine cho vài trăm quán trong khung,
--   vẫn nhanh khi có hàng chục nghìn cửa hàng. Nếu sau này bật PostGIS, xem ghi chú cuối file.
-- =====================================================================================================

-- ---------- 1. Danh mục tỉnh/thành (34 đơn vị) ----------
create table if not exists public.vn_provinces (
  code        text primary key check (code ~ '^[0-9]{2}$'),
  name        text not null,
  short_name  text not null,
  center_lat  double precision not null,
  center_lng  double precision not null
);
insert into public.vn_provinces (code, name, short_name, center_lat, center_lng) values
  ('01', 'Thành phố Hà Nội', 'Hà Nội', 21.0285, 105.8542),
  ('79', 'Thành phố Hồ Chí Minh', 'TP. Hồ Chí Minh', 10.7769, 106.7009),
  ('48', 'Thành phố Đà Nẵng', 'Đà Nẵng', 16.0544, 108.2022),
  ('31', 'Thành phố Hải Phòng', 'Hải Phòng', 20.8449, 106.6881),
  ('92', 'Thành phố Cần Thơ', 'Cần Thơ', 10.0452, 105.7469),
  ('46', 'Thành phố Huế', 'Huế', 16.4637, 107.5909),
  ('24', 'Tỉnh Bắc Ninh', 'Bắc Ninh', 21.2731, 106.1946),
  ('04', 'Tỉnh Cao Bằng', 'Cao Bằng', 22.6657, 106.2577),
  ('11', 'Tỉnh Điện Biên', 'Điện Biên', 21.386, 103.023),
  ('22', 'Tỉnh Quảng Ninh', 'Quảng Ninh', 20.9599, 107.0425),
  ('12', 'Tỉnh Lai Châu', 'Lai Châu', 22.3964, 103.4582),
  ('20', 'Tỉnh Lạng Sơn', 'Lạng Sơn', 21.8537, 106.7615),
  ('14', 'Tỉnh Sơn La', 'Sơn La', 21.3256, 103.9188),
  ('38', 'Tỉnh Thanh Hóa', 'Thanh Hóa', 19.8067, 105.7852),
  ('40', 'Tỉnh Nghệ An', 'Nghệ An', 18.6796, 105.6813),
  ('42', 'Tỉnh Hà Tĩnh', 'Hà Tĩnh', 18.342, 105.9057),
  ('08', 'Tỉnh Tuyên Quang', 'Tuyên Quang', 21.8236, 105.214),
  ('15', 'Tỉnh Lào Cai', 'Lào Cai', 21.7229, 104.9113),
  ('19', 'Tỉnh Thái Nguyên', 'Thái Nguyên', 21.5942, 105.8482),
  ('25', 'Tỉnh Phú Thọ', 'Phú Thọ', 21.3227, 105.4019),
  ('33', 'Tỉnh Hưng Yên', 'Hưng Yên', 20.6464, 106.0511),
  ('37', 'Tỉnh Ninh Bình', 'Ninh Bình', 20.2506, 105.9745),
  ('44', 'Tỉnh Quảng Trị', 'Quảng Trị', 17.4689, 106.6223),
  ('51', 'Tỉnh Quảng Ngãi', 'Quảng Ngãi', 15.1214, 108.8044),
  ('52', 'Tỉnh Gia Lai', 'Gia Lai', 13.7765, 109.2237),
  ('56', 'Tỉnh Khánh Hòa', 'Khánh Hòa', 12.2388, 109.1967),
  ('68', 'Tỉnh Lâm Đồng', 'Lâm Đồng', 11.9404, 108.4583),
  ('66', 'Tỉnh Đắk Lắk', 'Đắk Lắk', 12.6667, 108.05),
  ('75', 'Tỉnh Đồng Nai', 'Đồng Nai', 10.9574, 106.8427),
  ('80', 'Tỉnh Tây Ninh', 'Tây Ninh', 10.5359, 106.4137),
  ('82', 'Tỉnh Đồng Tháp', 'Đồng Tháp', 10.36, 106.36),
  ('86', 'Tỉnh Vĩnh Long', 'Vĩnh Long', 10.2537, 105.9722),
  ('91', 'Tỉnh An Giang', 'An Giang', 10.0125, 105.0809),
  ('96', 'Tỉnh Cà Mau', 'Cà Mau', 9.1769, 105.1524)
on conflict (code) do update set name = excluded.name, short_name = excluded.short_name,
  center_lat = excluded.center_lat, center_lng = excluded.center_lng;

-- ---------- 2. Địa chỉ chuẩn hóa cho cửa hàng ----------
alter table public.stores add column if not exists province_code  text references public.vn_provinces (code);
alter table public.stores add column if not exists province_name  text;
alter table public.stores add column if not exists district_code  text;
alter table public.stores add column if not exists district_name  text;
alter table public.stores add column if not exists ward_name      text;
alter table public.stores add column if not exists address_detail text;
alter table public.stores add column if not exists lat            double precision;
alter table public.stores add column if not exists lng            double precision;
do $$ begin
  -- Khung bao lãnh thổ Việt Nam (gồm Hoàng Sa, Trường Sa): chặn tọa độ nhập ngược thứ tự / ngoài nước.
  alter table public.stores add constraint stores_vn_coord_chk check (
    (lat is null and lng is null) or (lat between 8 and 23.5 and lng between 102 and 117.5));
exception when duplicate_object then null; end $$;

create index if not exists stores_province_idx          on public.stores (province_code);
create index if not exists stores_province_district_idx on public.stores (province_code, district_name);
-- Chỉ mục không gian không cần PostGIS: point(lng, lat) + GiST → truy vấn "<@ box" dùng chỉ mục.
create index if not exists stores_geo_gist_idx on public.stores using gist (point(lng, lat)) where lat is not null;

-- province_name luôn khớp province_code (client không phải gửi, không bị sửa lệch).
create or replace function public._fill_province_name() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.province_code is not null then
    select name into new.province_name from public.vn_provinces where code = new.province_code;
  else
    new.province_name := null;
  end if;
  return new;
end $$;
drop trigger if exists stores_fill_province on public.stores;
create trigger stores_fill_province before insert or update of province_code on public.stores
  for each row execute function public._fill_province_name();

-- ---------- 3. Loại túi (khớp bộ lọc ở màn Khám phá + BAG_CATEGORY_IDS ở src/data/mockData.js) ----------
-- Bánh ngọt · Cà phê & Đồ uống · Cơm & Món Việt · Trái cây & Rau củ · Đồ tươi sống siêu thị · Tổng hợp
create or replace function public._is_bag_category(p text) returns boolean
language sql immutable parallel safe as $$ select p in ('bakery', 'drink', 'meal', 'fresh', 'grocery', 'mixed') $$;
alter table public.bags add column if not exists category text not null default 'meal';
alter table public.bags drop constraint if exists bags_category_chk;
alter table public.bags add constraint bags_category_chk check (public._is_bag_category(category));
-- Chỉ các túi còn bán mới được get_nearby_bags quét → chỉ mục bộ phận nhỏ gọn.
create index if not exists bags_store_live_idx on public.bags (store_id, pickup_end) where is_active and quantity > 0;

-- ---------- 4. Đơn đăng ký mở gian hàng đối tác ----------
create table if not exists public.merchant_applications (
  id              uuid primary key default gen_random_uuid(),
  store_name      text not null check (char_length(store_name) between 2 and 120),
  category        text not null check (public._is_bag_category(category)),
  contact_name    text not null check (char_length(contact_name) between 2 and 80),
  phone           text not null check (phone ~ '^0[35789][0-9]{8}$'),
  province_code   text not null references public.vn_provinces (code),
  province_name   text,
  district_code   text,
  district_name   text check (district_name is null or char_length(district_name) <= 60),
  ward_name       text not null check (char_length(ward_name) between 2 and 80),
  address_detail  text not null check (char_length(address_detail) between 3 and 160),
  lat             double precision,
  lng             double precision,
  status          text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  submitted_by    uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  check ((lat is null and lng is null) or (lat between 8 and 23.5 and lng between 102 and 117.5))
);
-- Bảng tạo từ bản trước (4 danh mục) → nới ràng buộc theo danh sách mới.
alter table public.merchant_applications drop constraint if exists merchant_applications_category_check;
alter table public.merchant_applications add constraint merchant_applications_category_check check (public._is_bag_category(category));
create index if not exists merchant_apps_province_idx on public.merchant_applications (province_code, status);
create index if not exists merchant_apps_phone_idx    on public.merchant_applications (phone, created_at desc);
drop trigger if exists merchant_apps_fill_province on public.merchant_applications;
create trigger merchant_apps_fill_province before insert or update of province_code on public.merchant_applications
  for each row execute function public._fill_province_name();

-- ---------- 5. Danh sách chờ mở khu vực ----------
create table if not exists public.area_waitlist (
  id             uuid primary key default gen_random_uuid(),
  province_code  text not null references public.vn_provinces (code),
  district_name  text not null default '' check (char_length(district_name) <= 60),
  lat            double precision,   -- làm tròn 3 chữ số (~100 m) ở client: đủ xếp ưu tiên, không lộ nhà riêng
  lng            double precision,
  contact        text not null check (contact ~ '^0[35789][0-9]{8}$' or contact ~* '^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$'),
  user_id        uuid references auth.users (id) on delete set null,
  notified_at    timestamptz,
  created_at     timestamptz not null default now(),
  check ((lat is null and lng is null) or (lat between 8 and 23.5 and lng between 102 and 117.5)),
  unique (province_code, district_name, contact)
);
create index if not exists area_waitlist_area_idx on public.area_waitlist (province_code, district_name) where notified_at is null;

-- ---------- 6. RLS: client không đọc/ghi thẳng 2 bảng mới, chỉ qua RPC; Admin xem được ----------
alter table public.vn_provinces          enable row level security;
alter table public.merchant_applications enable row level security;
alter table public.area_waitlist         enable row level security;
revoke all on public.vn_provinces, public.merchant_applications, public.area_waitlist from anon, authenticated;
grant select on public.vn_provinces to anon, authenticated;
grant select on public.merchant_applications, public.area_waitlist to authenticated;
drop policy if exists vn_provinces_read on public.vn_provinces;
create policy vn_provinces_read on public.vn_provinces for select to anon, authenticated using (true);
drop policy if exists merchant_apps_admin_read on public.merchant_applications;
create policy merchant_apps_admin_read on public.merchant_applications for select to authenticated using (public.is_admin());
drop policy if exists area_waitlist_admin_read on public.area_waitlist;
create policy area_waitlist_admin_read on public.area_waitlist for select to authenticated using (public.is_admin());

-- Tổng hợp nhu cầu theo khu vực để quyết định mở tỉnh/thành tiếp theo (chỉ Admin thấy dữ liệu nhờ RLS).
create or replace view public.area_waitlist_summary with (security_invoker = true) as
  select w.province_code, p.short_name as province_name, nullif(w.district_name, '') as district_name,
         count(*) as waiting, max(w.created_at) as last_signup_at,
         (select count(*) from public.stores s where s.province_code = w.province_code) as stores_now
  from public.area_waitlist w join public.vn_provinces p on p.code = w.province_code
  where w.notified_at is null
  group by w.province_code, p.short_name, w.district_name
  order by waiting desc;
revoke all on public.area_waitlist_summary from anon;
grant select on public.area_waitlist_summary to authenticated;

-- ---------- 7. Khoảng cách Haversine (km) ----------
create or replace function public._haversine_km(lat1 double precision, lng1 double precision,
                                                lat2 double precision, lng2 double precision)
returns double precision language sql immutable strict parallel safe as $$
  select 2 * 6371.0088 * asin(least(1.0, sqrt(
           power(sin(radians(lat2 - lat1) / 2), 2) +
           cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))
$$;

-- ---------- 8. RPC: túi đang bán gần bạn / trong một tỉnh ----------
-- Hai chế độ (giống nút "📍" ở màn Khám phá):
--   · "Gần tôi": có user_lat/user_lng và KHÔNG có filter_province_code → mọi quán trong bán kính radius_km.
--   · Theo tỉnh/thành: có filter_province_code (+ filter_district_name) → mọi quán trong tỉnh; nếu có tọa độ
--     thì vẫn trả distance_km và sắp gần trước, nếu không thì sắp theo giờ nhận.
-- filter_time_slot: 'afternoon' 16–18h · 'evening' 18–20h · 'late' 20–22h (giờ Việt Nam), túi có khung nhận giao nhau.
-- Phân trang: p_limit (1–50) + p_offset; cột total_count = tổng số kết quả để client biết còn trang sau.
drop function if exists public.get_nearby_bags(double precision, double precision, double precision, text, text, text, text, integer, integer);
create or replace function public.get_nearby_bags(
  user_lat             double precision default null,
  user_lng             double precision default null,
  radius_km            double precision default 5,
  filter_province_code text default null,
  filter_district_name text default null,
  filter_category      text default null,
  filter_time_slot     text default null,
  p_limit              integer default 20,
  p_offset             integer default 0)
returns table (
  bag_id uuid, bag_name text, category text, price bigint, original_price bigint, quantity integer,
  pickup_start timestamptz, pickup_end timestamptz,
  store_id uuid, store_name text, province_code text, province_name text, district_name text,
  ward_name text, address_detail text, lat double precision, lng double precision,
  distance_km double precision, total_count bigint)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_has_pos  boolean := user_lat is not null and user_lng is not null;
  v_radius   double precision := least(greatest(coalesce(radius_km, 5), 0.5), 100);
  v_limit    integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset   integer := least(greatest(coalesce(p_offset, 0), 0), 10000);
  v_prov     text := nullif(trim(filter_province_code), '');
  v_dist     text := nullif(trim(filter_district_name), '');
  v_cat      text := nullif(nullif(trim(filter_category), ''), 'all');
  v_slot     text := nullif(nullif(trim(filter_time_slot), ''), 'all');
  v_from     time;
  v_to       time;
  v_dlat     double precision;
  v_dlng     double precision;
  v_box      box;
begin
  if (user_lat is null) <> (user_lng is null) then perform public._raise('INVALID_LOCATION'); end if;
  if v_has_pos and not (user_lat between 8 and 23.5 and user_lng between 102 and 117.5) then
    perform public._raise('INVALID_LOCATION', 'Tọa độ ngoài lãnh thổ Việt Nam');
  end if;
  if not v_has_pos and v_prov is null then perform public._raise('LOCATION_REQUIRED'); end if;
  if v_prov is not null and not exists (select 1 from public.vn_provinces where code = v_prov) then
    perform public._raise('INVALID_PROVINCE');
  end if;
  if v_cat is not null and not public._is_bag_category(v_cat) then perform public._raise('INVALID_CATEGORY'); end if;
  if v_slot is not null then
    case v_slot
      when 'afternoon' then v_from := '16:00'; v_to := '18:00';
      when 'evening'   then v_from := '18:00'; v_to := '20:00';
      when 'late'      then v_from := '20:00'; v_to := '22:00';
      else perform public._raise('INVALID_TIME_SLOT');
    end case;
  end if;

  if v_has_pos and v_prov is null then
    -- Khung bao quanh vị trí: 1° vĩ độ ≈ 111,045 km; 1° kinh độ co lại theo cos(vĩ độ).
    v_dlat := v_radius / 111.045;
    v_dlng := v_radius / (111.045 * greatest(cos(radians(user_lat)), 0.01));
    v_box  := box(point(user_lng - v_dlng, user_lat - v_dlat), point(user_lng + v_dlng, user_lat + v_dlat));
  end if;

  return query
  with cand as (
    select s.*,
           case when v_has_pos and s.lat is not null
                then public._haversine_km(user_lat, user_lng, s.lat, s.lng) end as d_km
    from public.stores s
    where (v_box is null or (s.lat is not null and point(s.lng, s.lat) <@ v_box))
      and (v_prov is null or s.province_code = v_prov)
      and (v_dist is null or s.district_name = v_dist)
  )
  select b.id, b.name, b.category, b.price, b.original_price, b.quantity, b.pickup_start, b.pickup_end,
         c.id, c.name, c.province_code, c.province_name, c.district_name, c.ward_name, c.address_detail, c.lat, c.lng,
         round(c.d_km::numeric, 2)::double precision, count(*) over ()
  from cand c
  join public.bags b on b.store_id = c.id and b.is_active and b.quantity > 0 and b.pickup_end > now()
  where (v_box is null or c.d_km <= v_radius)
    and (v_cat is null or b.category = v_cat)
    and (v_slot is null or (
          (b.pickup_start at time zone 'Asia/Ho_Chi_Minh')::time < v_to and
          (b.pickup_end   at time zone 'Asia/Ho_Chi_Minh')::time > v_from))
  order by c.d_km asc nulls last, b.pickup_start, b.id
  limit v_limit offset v_offset;
end $$;

-- ---------- 9. RPC: đăng ký nhận thông báo khi khu vực có quán ----------
create or replace function public.join_area_waitlist(
  p_province_code text, p_district_name text default null,
  p_lat double precision default null, p_lng double precision default null, p_contact text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_contact text := lower(regexp_replace(trim(coalesce(p_contact, '')), '[\s.-]', '', 'g'));
  v_dist    text := coalesce(left(trim(p_district_name), 60), '');
  v_id      uuid;
begin
  if not exists (select 1 from public.vn_provinces where code = p_province_code) then perform public._raise('INVALID_PROVINCE'); end if;
  if v_contact ~ '^\+?84[35789][0-9]{8}$' then v_contact := regexp_replace(v_contact, '^\+?84', '0'); end if;
  if position('@' in v_contact) > 0 then v_contact := lower(trim(p_contact)); end if;
  if not (v_contact ~ '^0[35789][0-9]{8}$' or v_contact ~* '^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$') then
    perform public._raise('INVALID_CONTACT');
  end if;
  if (p_lat is null) <> (p_lng is null) or (p_lat is not null and not (p_lat between 8 and 23.5 and p_lng between 102 and 117.5)) then
    perform public._raise('INVALID_LOCATION');
  end if;
  insert into public.area_waitlist (province_code, district_name, lat, lng, contact, user_id)
  values (p_province_code, v_dist, round(p_lat::numeric, 3), round(p_lng::numeric, 3), v_contact, auth.uid())
  on conflict (province_code, district_name, contact) do nothing
  returning id into v_id;
  return jsonb_build_object('ok', true, 'already', v_id is null);
end $$;

-- ---------- 10. RPC: gửi đơn đăng ký mở gian hàng ----------
create or replace function public.submit_merchant_application(
  p_store_name text, p_category text, p_contact_name text, p_phone text,
  p_province_code text, p_district_name text, p_ward_name text, p_address_detail text,
  p_lat double precision default null, p_lng double precision default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_phone text := regexp_replace(regexp_replace(coalesce(p_phone, ''), '[\s.-]', '', 'g'), '^\+?84', '0');
  v_id    uuid;
begin
  if not exists (select 1 from public.vn_provinces where code = p_province_code) then perform public._raise('INVALID_PROVINCE'); end if;
  if v_phone !~ '^0[35789][0-9]{8}$' then perform public._raise('INVALID_PHONE'); end if;
  if char_length(trim(coalesce(p_store_name, ''))) < 2 or char_length(trim(coalesce(p_contact_name, ''))) < 2
     or char_length(trim(coalesce(p_ward_name, ''))) < 2 or char_length(trim(coalesce(p_address_detail, ''))) < 3 then
    perform public._raise('MISSING_FIELDS');
  end if;
  if (p_lat is null) <> (p_lng is null) or (p_lat is not null and not (p_lat between 8 and 23.5 and p_lng between 102 and 117.5)) then
    perform public._raise('INVALID_LOCATION');
  end if;
  -- Chống gửi lặp / spam: mỗi số điện thoại tối đa 3 đơn trong 24 giờ.
  if (select count(*) from public.merchant_applications where phone = v_phone and created_at > now() - interval '24 hours') >= 3 then
    perform public._raise('TOO_MANY_REQUESTS');
  end if;
  insert into public.merchant_applications (store_name, category, contact_name, phone, province_code,
         district_name, ward_name, address_detail, lat, lng, submitted_by)
  values (left(trim(p_store_name), 120), p_category, left(trim(p_contact_name), 80), v_phone, p_province_code,
          nullif(left(trim(coalesce(p_district_name, '')), 60), ''), left(trim(p_ward_name), 80), left(trim(p_address_detail), 160),
          p_lat, p_lng, auth.uid())
  returning id into v_id;
  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

-- ---------- 11. Quyền gọi hàm (anon được tìm túi, đăng ký chờ & đăng ký đối tác) ----------
revoke execute on function public._fill_province_name() from public, anon, authenticated;
revoke execute on function public._haversine_km(double precision, double precision, double precision, double precision) from public;
grant  execute on function public._haversine_km(double precision, double precision, double precision, double precision) to anon, authenticated;
grant  execute on function public._is_bag_category(text) to anon, authenticated;
revoke execute on function
  public.get_nearby_bags(double precision, double precision, double precision, text, text, text, text, integer, integer),
  public.join_area_waitlist(text, text, double precision, double precision, text),
  public.submit_merchant_application(text, text, text, text, text, text, text, text, double precision, double precision)
  from public;
grant execute on function
  public.get_nearby_bags(double precision, double precision, double precision, text, text, text, text, integer, integer),
  public.join_area_waitlist(text, text, double precision, double precision, text),
  public.submit_merchant_application(text, text, text, text, text, text, text, text, double precision, double precision)
  to anon, authenticated;

-- ---------- Ghi chú: chuyển sang PostGIS (tùy chọn, khi > vài trăm nghìn quán) ----------
--   create extension if not exists postgis with schema extensions;
--   alter table public.stores add column geog geography(Point, 4326)
--     generated always as (case when lat is null then null else extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::geography end) stored;
--   create index stores_geog_gist on public.stores using gist (geog);
--   → thay điều kiện khung bao bằng st_dwithin(geog, st_makepoint(user_lng, user_lat)::geography, v_radius * 1000)
--     và _haversine_km bằng st_distance(...) / 1000. Chữ ký RPC giữ nguyên nên app không phải sửa.
