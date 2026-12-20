-- =====================================================================================================
-- BlindBag – Ẩm thực giờ vàng · QUẢN LÝ SẢN PHẨM & THIẾT LẬP GIÁ (MyStore)
-- Thứ tự chạy trên Supabase (SQL Editor), mọi file đều chạy lại được:
--   wallet_schema.sql → account_deletion_rpc.sql → schema_nationwide.sql → merchant_bags_upgrade.sql
--   (file này định nghĩa lại get_nearby_bags với ảnh/mô tả/tag dị ứng — chạy lại schema_nationwide.sql thì chạy lại cả file này.)
--
-- Nội dung:
--   1. Cột mới của bags: sale_price, description, image_url, allergen_tags, allergen_note, is_recurring,
--      daily_default_quantity, giờ mẫu (mở bán / nhận) cho túi lặp lại mỗi ngày + ràng buộc giá & tồn kho.
--   2. RPC cho chủ quán: merchant_upsert_bag (tạo / sửa / nhân bản), merchant_set_bag_active (bật/tắt mở bán),
--      merchant_adjust_bag_quantity (−1 / +1). "Báo hết hàng hôm nay" dùng report_bag_sold_out có sẵn (hoàn tiền vào Ví).
--   3. reset_recurring_bags(): chạy bằng pg_cron lúc 00:05 giờ Việt Nam → túi lặp lại về số lượng mặc định.
--   4. Supabase Storage: bucket công khai "bag-images" (≤ 1 MB, chỉ JPG/PNG/WebP) + RLS: chủ quán chỉ ghi vào
--      thư mục <store_id>/ của cửa hàng mình.
--
-- Giá: cột `price` vẫn là nguồn sự thật mà các RPC ví/thanh toán (VietQR/PayOS/MoMo) đang dùng.
--      `sale_price` là cột sinh tự động = price (đọc theo tên mới, không thể ghi lệch) — không phải sửa luồng ví.
-- =====================================================================================================

-- ---------- 1. Cột & ràng buộc ----------
alter table public.bags add column if not exists sale_price             bigint generated always as (price) stored;
alter table public.bags add column if not exists description            text not null default '';
alter table public.bags add column if not exists image_url              text;
alter table public.bags add column if not exists allergen_tags          text[] not null default '{}';
alter table public.bags add column if not exists allergen_note          text not null default '';
alter table public.bags add column if not exists is_recurring           boolean not null default true;
alter table public.bags add column if not exists daily_default_quantity integer not null default 5;
alter table public.bags add column if not exists sale_open_time         time;            -- null = mở bán ngay
alter table public.bags add column if not exists pickup_from_time       time;            -- giờ mẫu (Asia/Ho_Chi_Minh)
alter table public.bags add column if not exists pickup_to_time         time;
alter table public.bags add column if not exists last_reset_on          date;
alter table public.bags add column if not exists updated_at             timestamptz not null default now();
-- is_active đã có từ wallet_schema.sql; đảm bảo tồn tại nếu bảng bags tạo từ nơi khác.
alter table public.bags add column if not exists is_active              boolean not null default true;

-- Giờ mẫu cho túi cũ: lấy từ khung nhận hiện tại.
update public.bags set
  pickup_from_time = coalesce(pickup_from_time, (pickup_start at time zone 'Asia/Ho_Chi_Minh')::time),
  pickup_to_time   = coalesce(pickup_to_time,   (pickup_end   at time zone 'Asia/Ho_Chi_Minh')::time)
where pickup_from_time is null or pickup_to_time is null;

alter table public.bags drop constraint if exists bags_sale_price_chk;
alter table public.bags add constraint bags_sale_price_chk check (sale_price > 0);
alter table public.bags drop constraint if exists bags_quantity_chk;
alter table public.bags add constraint bags_quantity_chk check (quantity >= 0);
alter table public.bags drop constraint if exists bags_daily_qty_chk;
alter table public.bags add constraint bags_daily_qty_chk check (daily_default_quantity between 1 and 200);
alter table public.bags drop constraint if exists bags_text_len_chk;
alter table public.bags add constraint bags_text_len_chk check (
  char_length(name) between 3 and 80 and char_length(description) <= 300 and char_length(allergen_note) <= 160) not valid;
alter table public.bags drop constraint if exists bags_allergen_tags_chk;
alter table public.bags add constraint bags_allergen_tags_chk check (
  allergen_tags <@ array['dairy', 'nuts', 'egg', 'gluten', 'seafood', 'soy', 'pork', 'caffeine', 'spicy', 'vegan']::text[]
  and cardinality(allergen_tags) <= 10
  and not ('vegan' = any (allergen_tags) and allergen_tags && array['dairy', 'egg', 'seafood', 'pork']::text[]));
-- Ảnh: ảnh mẫu trong app ("sample:<danh mục>:<a|b|c>") hoặc file trong bucket bag-images của chính dự án Supabase.
alter table public.bags drop constraint if exists bags_image_url_chk;
alter table public.bags add constraint bags_image_url_chk check (
  image_url is null
  or image_url ~ '^sample:(bakery|drink|meal|fresh|grocery|mixed):[abc]$'
  or (char_length(image_url) <= 500 and image_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/bag-images/[0-9a-f-]{36}/[A-Za-z0-9_-]{8,64}\.(webp|jpg|jpeg|png)$'));
alter table public.bags drop constraint if exists bags_pickup_time_chk;
alter table public.bags add constraint bags_pickup_time_chk check (
  pickup_from_time is null or pickup_to_time is null or pickup_to_time > pickup_from_time);
alter table public.bags drop constraint if exists bags_sale_open_chk;
alter table public.bags add constraint bags_sale_open_chk check (
  sale_open_time is null or pickup_from_time is null or sale_open_time <= pickup_from_time);
-- Giá giờ vàng phải thấp hơn giá gốc (giá gốc để trống = túi cũ chưa khai báo; RPC merchant_upsert_bag luôn bắt buộc).
-- NOT VALID rồi thử VALIDATE: dữ liệu cũ sạch → ràng buộc đầy đủ; còn dòng cũ sai → vẫn chặn mọi dòng thêm/sửa từ nay.
alter table public.bags drop constraint if exists bags_discount_chk;
alter table public.bags add constraint bags_discount_chk check (original_price > sale_price) not valid;
do $$ begin
  alter table public.bags validate constraint bags_discount_chk;
exception when check_violation then
  raise notice 'bags_discount_chk: còn túi cũ có giá gốc ≤ giá giờ vàng — ràng buộc chỉ áp dụng cho dữ liệu thêm/sửa từ nay.';
end $$;
do $$ begin
  alter table public.bags validate constraint bags_text_len_chk;
exception when check_violation then
  raise notice 'bags_text_len_chk: còn tên túi cũ ngoài 3–80 ký tự — ràng buộc chỉ áp dụng cho dữ liệu thêm/sửa từ nay.';
end $$;

create index if not exists bags_store_idx on public.bags (store_id, is_active);
create index if not exists bags_recurring_idx on public.bags (last_reset_on) where is_recurring and is_active;

-- ---------- 2. Hàm kiểm tra dùng chung ----------
create or replace function public._bag_today_ts(p_time time) returns timestamptz
language sql stable set search_path = public, pg_temp as $$
  select ((now() at time zone 'Asia/Ho_Chi_Minh')::date + p_time) at time zone 'Asia/Ho_Chi_Minh'
$$;

create or replace function public._check_bag_input(
  p_store_id uuid, p_name text, p_category text, p_description text, p_allergen_tags text[], p_allergen_note text,
  p_image_url text, p_original_price bigint, p_sale_price bigint, p_daily_quantity integer,
  p_sale_open time, p_pickup_from time, p_pickup_to time)
returns void language plpgsql stable set search_path = public, pg_temp as $$
begin
  if char_length(btrim(coalesce(p_name, ''))) not between 3 and 80 then perform public._raise('INVALID_NAME'); end if;
  if not public._is_bag_category(p_category) then perform public._raise('INVALID_CATEGORY'); end if;
  if char_length(btrim(coalesce(p_description, ''))) not between 10 and 300 then perform public._raise('INVALID_DESCRIPTION'); end if;
  if char_length(coalesce(p_allergen_note, '')) > 160 then perform public._raise('INVALID_ALLERGEN_NOTE'); end if;
  if p_original_price is null or p_original_price <= 0 or p_original_price > 10000000 then perform public._raise('INVALID_ORIGINAL_PRICE'); end if;
  if p_sale_price is null or p_sale_price < 5000 or p_sale_price > 2000000 then perform public._raise('INVALID_SALE_PRICE'); end if;
  if p_sale_price >= p_original_price then perform public._raise('SALE_PRICE_NOT_BELOW_ORIGINAL'); end if;
  if p_daily_quantity is null or p_daily_quantity not between 1 and 200 then perform public._raise('INVALID_QUANTITY'); end if;
  if p_pickup_from is null or p_pickup_to is null or p_pickup_to <= p_pickup_from then perform public._raise('INVALID_PICKUP_WINDOW'); end if;
  if p_sale_open is not null and p_sale_open > p_pickup_from then perform public._raise('INVALID_SALE_OPEN'); end if;
  -- Ảnh tải lên phải nằm trong thư mục của chính cửa hàng (không mượn ảnh quán khác).
  if p_image_url is not null and p_image_url !~ '^sample:' and position('/bag-images/' || p_store_id::text || '/' in p_image_url) = 0 then
    perform public._raise('INVALID_IMAGE');
  end if;
end $$;

-- ---------- 3. RPC: tạo / sửa / nhân bản túi ----------
-- p_bag_id = null → tạo mới (nhân bản = tạo mới từ dữ liệu túi cũ ở client). Đơn đã đặt giữ nguyên giá lúc thanh toán.
create or replace function public.merchant_upsert_bag(
  p_store_id uuid, p_bag_id uuid, p_name text, p_category text, p_description text,
  p_allergen_tags text[], p_allergen_note text, p_image_url text,
  p_original_price bigint, p_sale_price bigint, p_daily_quantity integer,
  p_sale_open time, p_pickup_from time, p_pickup_to time, p_is_recurring boolean default true)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  b public.bags;
  v_start timestamptz;
  v_end   timestamptz;
  v_tags  text[] := coalesce((select array_agg(distinct t order by t) from unnest(coalesce(p_allergen_tags, '{}')) t), '{}');
begin
  perform public._require_store_owner(p_store_id);
  perform public._check_bag_input(p_store_id, p_name, p_category, p_description, v_tags, p_allergen_note, p_image_url,
                                  p_original_price, p_sale_price, p_daily_quantity, p_sale_open, p_pickup_from, p_pickup_to);
  v_start := public._bag_today_ts(p_pickup_from);
  v_end   := public._bag_today_ts(p_pickup_to);

  if p_bag_id is null then
    -- Tạo lúc đã qua giờ nhận hôm nay → khung nhận bắt đầu từ ngày mai.
    if v_end <= now() then v_start := v_start + interval '1 day'; v_end := v_end + interval '1 day'; end if;
    insert into public.bags (store_id, name, category, description, allergen_tags, allergen_note, image_url,
                             original_price, price, quantity, daily_default_quantity, is_recurring, is_active,
                             sale_open_time, pickup_from_time, pickup_to_time, pickup_start, pickup_end, last_reset_on)
    values (p_store_id, btrim(p_name), p_category, btrim(p_description), v_tags, btrim(coalesce(p_allergen_note, '')), p_image_url,
            p_original_price, p_sale_price, p_daily_quantity, p_daily_quantity, coalesce(p_is_recurring, true), true,
            p_sale_open, p_pickup_from, p_pickup_to, v_start, v_end, (now() at time zone 'Asia/Ho_Chi_Minh')::date)
    returning * into b;
    return jsonb_build_object('ok', true, 'id', b.id, 'created', true);
  end if;

  select * into b from public.bags where id = p_bag_id for update;
  if not found or b.store_id <> p_store_id then perform public._raise('BAG_NOT_FOUND'); end if;
  -- Giữ ngày của khung nhận hiện tại, chỉ đổi giờ.
  v_start := ((b.pickup_start at time zone 'Asia/Ho_Chi_Minh')::date + p_pickup_from) at time zone 'Asia/Ho_Chi_Minh';
  v_end   := ((b.pickup_start at time zone 'Asia/Ho_Chi_Minh')::date + p_pickup_to)   at time zone 'Asia/Ho_Chi_Minh';
  update public.bags set
    name = btrim(p_name), category = p_category, description = btrim(p_description), allergen_tags = v_tags,
    allergen_note = btrim(coalesce(p_allergen_note, '')), image_url = p_image_url,
    original_price = p_original_price, price = p_sale_price, daily_default_quantity = p_daily_quantity,
    is_recurring = coalesce(p_is_recurring, true), sale_open_time = p_sale_open,
    pickup_from_time = p_pickup_from, pickup_to_time = p_pickup_to, pickup_start = v_start, pickup_end = v_end,
    updated_at = now()
  where id = b.id;
  -- Quán gia hạn giờ nhận → đơn đang chờ đi theo (không bao giờ rút ngắn: tránh đối soát sớm cho quán).
  update public.orders set pickup_end = greatest(pickup_end, v_end)
   where bag_id = b.id and status = 'paid_pending_pickup';
  return jsonb_build_object('ok', true, 'id', b.id, 'created', false);
end $$;

-- ---------- 4. RPC: công tắc Bật/Tắt mở bán ----------
create or replace function public.merchant_set_bag_active(p_bag_id uuid, p_active boolean)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare b public.bags;
begin
  select * into b from public.bags where id = p_bag_id for update;
  if not found then perform public._raise('BAG_NOT_FOUND'); end if;
  perform public._require_store_owner(b.store_id);
  update public.bags set is_active = coalesce(p_active, false), updated_at = now() where id = b.id;
  return jsonb_build_object('ok', true, 'id', b.id, 'is_active', coalesce(p_active, false));
end $$;

-- ---------- 5. RPC: −1 / +1 tồn kho hôm nay ----------
-- Không cho giảm dưới 0. Muốn hủy đơn đã đặt thì dùng report_bag_sold_out / merchant_refund_order (có hoàn tiền).
create or replace function public.merchant_adjust_bag_quantity(p_bag_id uuid, p_delta integer)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare b public.bags;
begin
  if p_delta is null or p_delta not between -50 and 50 or p_delta = 0 then perform public._raise('INVALID_QUANTITY'); end if;
  select * into b from public.bags where id = p_bag_id for update;
  if not found then perform public._raise('BAG_NOT_FOUND'); end if;
  perform public._require_store_owner(b.store_id);
  update public.bags set quantity = least(greatest(quantity + p_delta, 0), 500), updated_at = now()
   where id = b.id returning * into b;
  return jsonb_build_object('ok', true, 'id', b.id, 'quantity', b.quantity);
end $$;

-- ---------- 6. Sang ngày mới: túi "Lặp lại mỗi ngày" về số lượng mặc định ----------
-- Chạy bằng pg_cron (không cấp quyền cho anon/authenticated). Idempotent theo ngày: chạy 2 lần trong ngày không đổi gì.
create or replace function public.reset_recurring_bags()
returns integer language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  n integer;
begin
  update public.bags b set
    quantity = case when b.is_recurring and b.is_active then b.daily_default_quantity else 0 end,
    pickup_start = (v_today + coalesce(b.pickup_from_time, (b.pickup_start at time zone 'Asia/Ho_Chi_Minh')::time)) at time zone 'Asia/Ho_Chi_Minh',
    pickup_end   = (v_today + coalesce(b.pickup_to_time,   (b.pickup_end   at time zone 'Asia/Ho_Chi_Minh')::time)) at time zone 'Asia/Ho_Chi_Minh',
    last_reset_on = v_today,
    updated_at = now()
  where b.last_reset_on is distinct from v_today
    and (b.is_recurring or b.quantity > 0);
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- 7. get_nearby_bags: thêm ảnh, mô tả, tag dị ứng; ẩn túi chưa tới giờ mở bán ----------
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
  bag_id uuid, bag_name text, category text, price bigint, sale_price bigint, original_price bigint, quantity integer,
  pickup_start timestamptz, pickup_end timestamptz, image_url text, description text, allergen_tags text[], allergen_note text,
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
  select b.id, b.name, b.category, b.price, b.sale_price, b.original_price, b.quantity, b.pickup_start, b.pickup_end,
         b.image_url, b.description, b.allergen_tags, b.allergen_note,
         c.id, c.name, c.province_code, c.province_name, c.district_name, c.ward_name, c.address_detail, c.lat, c.lng,
         round(c.d_km::numeric, 2)::double precision, count(*) over ()
  from cand c
  join public.bags b on b.store_id = c.id and b.is_active and b.quantity > 0 and b.pickup_end > now()
  where (v_box is null or c.d_km <= v_radius)
    and (v_cat is null or b.category = v_cat)
    -- Túi hẹn giờ mở bán: chỉ hiện từ giờ mở bán của đúng ngày nhận túi.
    and (b.sale_open_time is null
         or now() >= ((b.pickup_start at time zone 'Asia/Ho_Chi_Minh')::date + b.sale_open_time) at time zone 'Asia/Ho_Chi_Minh')
    and (v_slot is null or (
          (b.pickup_start at time zone 'Asia/Ho_Chi_Minh')::time < v_to and
          (b.pickup_end   at time zone 'Asia/Ho_Chi_Minh')::time > v_from))
  order by c.d_km asc nulls last, b.pickup_start, b.id
  limit v_limit offset v_offset;
end $$;

-- ---------- 8. Supabase Storage: bucket "bag-images" ----------
-- Công khai để app hiển thị ảnh qua URL; giới hạn 1 MB và chỉ nhận ảnh (app đã nén còn ~100–350 KB).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bag-images', 'bag-images', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Đường dẫn hợp lệ: <store_id>/<tên ngẫu nhiên>.<webp|jpg|jpeg|png> → trả store_id, sai dạng → null (bị chặn).
create or replace function public._bag_image_store(p_name text) returns uuid
language sql immutable parallel safe as $$
  select case when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[A-Za-z0-9_-]{8,64}\.(webp|jpg|jpeg|png)$'
              then split_part(p_name, '/', 1)::uuid end
$$;

drop policy if exists bag_images_owner_select on storage.objects;
create policy bag_images_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'bag-images' and public.owns_store(public._bag_image_store(name)));
drop policy if exists bag_images_owner_insert on storage.objects;
create policy bag_images_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'bag-images' and public.owns_store(public._bag_image_store(name)));
drop policy if exists bag_images_owner_update on storage.objects;
create policy bag_images_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'bag-images' and public.owns_store(public._bag_image_store(name)))
  with check (bucket_id = 'bag-images' and public.owns_store(public._bag_image_store(name)));
drop policy if exists bag_images_owner_delete on storage.objects;
create policy bag_images_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'bag-images' and public.owns_store(public._bag_image_store(name)));

-- ---------- 9. Quyền gọi hàm ----------
revoke execute on function
  public._bag_today_ts(time),
  public._check_bag_input(uuid, text, text, text, text[], text, text, bigint, bigint, integer, time, time, time),
  public.reset_recurring_bags(),
  public.merchant_upsert_bag(uuid, uuid, text, text, text, text[], text, text, bigint, bigint, integer, time, time, time, boolean),
  public.merchant_set_bag_active(uuid, boolean),
  public.merchant_adjust_bag_quantity(uuid, integer),
  public.get_nearby_bags(double precision, double precision, double precision, text, text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public._bag_image_store(text), public.owns_store(uuid) to authenticated;
grant execute on function
  public.merchant_upsert_bag(uuid, uuid, text, text, text, text[], text, text, bigint, bigint, integer, time, time, time, boolean),
  public.merchant_set_bag_active(uuid, boolean),
  public.merchant_adjust_bag_quantity(uuid, integer)
  to authenticated;
grant execute on function
  public.get_nearby_bags(double precision, double precision, double precision, text, text, text, text, integer, integer)
  to anon, authenticated;

-- ---------- 10. Lịch chạy (bật pg_cron trong Database → Extensions rồi chạy 1 lần) ----------
-- 00:05 giờ Việt Nam = 17:05 UTC:
-- select cron.schedule('blindbag-reset-recurring-bags', '5 17 * * *', $$select public.reset_recurring_bags()$$);
