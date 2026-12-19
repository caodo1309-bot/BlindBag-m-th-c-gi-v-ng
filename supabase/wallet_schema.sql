-- =============================================================================
-- BlindBag – Ẩm thực giờ vàng · VÍ NỘI BỘ (In-App Wallet) cho Khách hàng & Cửa hàng
-- Supabase / PostgreSQL 15+ · chạy toàn bộ file trong SQL Editor (idempotent: chạy lại được)
--
-- NGUYÊN TẮC BẤT BIẾN (LEDGER-FIRST)
--   1. Client KHÔNG BAO GIỜ ghi trực tiếp vào wallets / wallet_transactions / orders / payout_requests:
--      RLS chỉ cho SELECT dữ liệu của chính mình, mọi INSERT/UPDATE/DELETE từ anon/authenticated bị chặn.
--   2. Mọi biến động số dư đi qua RPC SECURITY DEFINER → hàm nội bộ _ledger_post():
--      khóa dòng ví (SELECT … FOR UPDATE), kiểm tra số dư không âm, cập nhật số dư VÀ ghi 1 dòng
--      sổ cái bất biến trong CÙNG transaction. Trigger chặn mọi UPDATE số dư không đi qua _ledger_post.
--   3. Tiền là BIGINT, đơn vị đồng (VNĐ không có phần lẻ) → không có sai số thập phân.
--   4. Idempotency: wallet_transactions.idempotency_key UNIQUE (và orders / payout_requests cũng có
--      khóa riêng). Gọi lại RPC với cùng khóa (mạng lag, bấm 2 lần, webhook bắn lại) trả về kết quả cũ,
--      không trừ/cộng tiền lần hai.
--   5. Thứ tự khóa cố định để không deadlock: bags → orders → wallets (theo id tăng dần) → payout_requests.
--   6. Ký quỹ (escrow): tiền thực nhận của quán vào pending_balance khi khách trả tiền, chỉ chuyển sang
--      available_balance khi khách xác nhận nhận túi hoặc quá khung nhận + thời gian ân hạn mà không khiếu nại.
--
-- Bảng lõi profiles / stores / bags / orders được tạo tối giản nếu dự án chưa có; nếu đã có, file chỉ
-- bổ sung cột còn thiếu (ADD COLUMN IF NOT EXISTS). Xem hướng dẫn: deploy/WALLET.md
-- =============================================================================

begin;

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 0. Hằng số nghiệp vụ (đổi ở đây, không rải số trong code)
-- -----------------------------------------------------------------------------
create or replace function public.wallet_settings(p_key text)
returns bigint language sql immutable as $$
  select case p_key
    when 'min_payout'          then 100000      -- rút tối thiểu 100.000đ
    when 'max_payout'          then 50000000    -- rút tối đa 50.000.000đ / lệnh
    when 'min_topup'           then 10000       -- nạp tối thiểu 10.000đ
    when 'max_topup'           then 10000000    -- nạp tối đa 10.000.000đ / giao dịch
    when 'max_wallet_balance'  then 20000000    -- trần số dư ví khách (ví điện tử nội bộ)
    when 'max_bags_per_order'  then 10
    when 'settle_grace_min'    then 30          -- quá giờ nhận 30 phút không khiếu nại → đối soát cho quán
    when 'vietqr_hold_min'     then 15          -- giữ túi 15 phút chờ chuyển khoản VietQR
  end::bigint
$$;

-- -----------------------------------------------------------------------------
-- 1. Bảng lõi (tối giản) — chỉ tạo nếu chưa có
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  created_at  timestamptz not null default now()
);
alter table public.profiles add column if not exists role text not null default 'customer';
alter table public.profiles add column if not exists wallet_code text;
-- Tài khoản đã xóa (supabase/account_deletion_rpc.sql): hồ sơ được ẩn danh, giữ id để chứng từ còn đối soát được.
alter table public.profiles add column if not exists deleted_at timestamptz;
do $$ begin
  alter table public.profiles add constraint profiles_role_chk check (role in ('customer', 'merchant', 'admin'));
exception when duplicate_object then null; end $$;
create unique index if not exists profiles_wallet_code_uq on public.profiles (wallet_code);

create table if not exists public.stores (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references public.profiles (id),
  name        text not null,
  created_at  timestamptz not null default now()
);
-- Phí nền tảng theo basis point: 1500 = 15%. Mỗi đơn chụp lại tỷ lệ lúc thanh toán.
alter table public.stores add column if not exists commission_bps integer not null default 1500;
do $$ begin
  alter table public.stores add constraint stores_commission_chk check (commission_bps between 0 and 5000);
exception when duplicate_object then null; end $$;

create table if not exists public.bags (
  id              uuid primary key default gen_random_uuid(),
  store_id        uuid not null references public.stores (id),
  name            text not null,
  price           bigint not null check (price > 0),
  original_price  bigint check (original_price is null or original_price >= price),
  quantity        integer not null default 0 check (quantity >= 0),
  pickup_start    timestamptz not null,
  pickup_end      timestamptz not null,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  check (pickup_end > pickup_start)
);

create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_no          bigint generated always as identity (start with 100001) unique,  -- dùng cho nội dung CK: "BB100001"
  customer_id       uuid not null references public.profiles (id),
  store_id          uuid not null references public.stores (id),
  bag_id            uuid not null references public.bags (id),
  quantity          integer not null check (quantity > 0),
  unit_price        bigint not null check (unit_price > 0),
  gross_amount      bigint not null check (gross_amount > 0),
  commission_bps    integer not null check (commission_bps between 0 and 5000),
  platform_fee      bigint not null check (platform_fee >= 0),
  merchant_net      bigint not null check (merchant_net >= 0),
  payment_method    text not null,
  status            text not null check (status in (
                      'awaiting_payment',     -- VietQR: đang giữ túi chờ chuyển khoản
                      'paid_pending_pickup',  -- đã thanh toán, chờ khách tới nhận
                      'picked_up',            -- khách xác nhận đã nhận túi
                      'expired',              -- quá khung nhận, không khiếu nại → đã đối soát cho quán
                      'refunded',             -- quán hủy / hết suất → đã hoàn 100% về ví khách
                      'cancelled')),          -- VietQR không chuyển khoản kịp → nhả túi
  settlement_status text not null default 'none' check (settlement_status in ('none', 'escrow', 'settled', 'reversed')),
  dispute_open      boolean not null default false,
  dispute_reason    text,
  pickup_end        timestamptz not null,
  payment_due_at    timestamptz,
  paid_at           timestamptz,
  picked_up_at      timestamptz,
  settled_at        timestamptz,
  refunded_at       timestamptz,
  refund_reason     text,
  idempotency_key   text not null unique,
  created_at        timestamptz not null default now(),
  check (platform_fee + merchant_net = gross_amount),
  check (gross_amount = unit_price * quantity)
);
-- Phương thức thanh toán: Ví BlindBag, chuyển khoản VietQR, ví MoMo (đặt lại ràng buộc để chạy lại file trên DB cũ vẫn cập nhật).
alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders add constraint orders_payment_method_check check (payment_method in ('wallet', 'vietqr', 'momo'));

-- Cách nhận túi: khách tự đến (self) hoặc nhờ tài xế Grab/Ahamove lấy hộ (shipper) — chỉ là ghi chú cho quán.
alter table public.orders add column if not exists pickup_method text not null default 'self';
do $$ begin
  alter table public.orders add constraint orders_pickup_method_chk check (pickup_method in ('self', 'shipper'));
exception when duplicate_object then null; end $$;

create index if not exists orders_customer_idx on public.orders (customer_id, created_at desc);
create index if not exists orders_store_idx on public.orders (store_id, created_at desc);
create index if not exists orders_settle_due_idx on public.orders (pickup_end)
  where status = 'paid_pending_pickup' and settlement_status = 'escrow';

-- -----------------------------------------------------------------------------
-- 2. Bảng ví
-- -----------------------------------------------------------------------------
create table if not exists public.wallets (
  id                 uuid primary key default gen_random_uuid(),
  kind               text not null check (kind in ('customer', 'merchant', 'platform')),
  owner_id           uuid references public.profiles (id),   -- ví khách: chủ ví
  store_id           uuid unique references public.stores (id), -- ví cửa hàng: 1 ví / quán
  available_balance  bigint not null default 0 check (available_balance >= 0),
  pending_balance    bigint not null default 0 check (pending_balance >= 0),
  currency           char(3) not null default 'VND' check (currency = 'VND'),
  status             text not null default 'active' check (status in ('active', 'frozen')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (
    (kind = 'customer' and owner_id is not null and store_id is null) or
    (kind = 'merchant' and owner_id is null and store_id is not null) or
    (kind = 'platform' and owner_id is null and store_id is null)
  )
);
create unique index if not exists wallets_customer_uq on public.wallets (owner_id) where kind = 'customer';
create unique index if not exists wallets_platform_uq on public.wallets (kind) where kind = 'platform';

create table if not exists public.merchant_bank_accounts (
  store_id        uuid primary key references public.stores (id),
  bank_bin        text not null check (bank_bin ~ '^[0-9]{6}$'),          -- mã BIN Napas, vd 970436 (VCB)
  bank_name       text not null check (char_length(bank_name) between 2 and 80),
  account_number  text not null check (account_number ~ '^[0-9]{6,19}$'),
  account_holder  text not null check (account_holder ~ '^[A-Z ]{2,80}$'), -- IN HOA KHÔNG DẤU như trên thẻ
  updated_by      uuid references public.profiles (id),
  updated_at      timestamptz not null default now()
);

create table if not exists public.payout_requests (
  id               uuid primary key default gen_random_uuid(),
  payout_no        bigint generated always as identity (start with 5001) unique,
  store_id         uuid not null references public.stores (id),
  wallet_id        uuid not null references public.wallets (id),
  amount           bigint not null check (amount > 0),
  status           text not null default 'pending' check (status in ('pending', 'paid', 'rejected')),
  bank_bin         text not null,          -- ảnh chụp tài khoản nhận tại thời điểm tạo lệnh
  bank_name        text not null,
  account_number   text not null,
  account_holder   text not null,
  idempotency_key  text not null unique,
  requested_by     uuid not null references public.profiles (id),
  reviewed_by      uuid references public.profiles (id),
  reviewed_at      timestamptz,
  review_note      text,
  bank_reference   text,                   -- mã giao dịch ngân hàng khi Admin đã chuyển
  created_at       timestamptz not null default now()
);
create index if not exists payout_store_idx on public.payout_requests (store_id, created_at desc);
create index if not exists payout_pending_idx on public.payout_requests (created_at) where status = 'pending';

create table if not exists public.wallet_transactions (
  id                 bigint generated always as identity primary key,
  wallet_id          uuid not null references public.wallets (id),
  type               text not null check (type in (
                       'topup',                 -- khách nạp tiền (VietQR/PayOS webhook)
                       'order_payment',         -- khách trả túi bằng ví (available −)
                       'order_refund',          -- hoàn 100% cho khách (available +)
                       'order_escrow',          -- quán: doanh thu ròng chờ giao túi (pending +)
                       'order_settlement',      -- quán: pending → available khi giao túi xong
                       'pending_reversal',      -- quán: đơn bị hủy trước khi giao (pending −)
                       'commission_escrow',     -- nền tảng: phí chờ đối soát (pending +)
                       'commission_settlement', -- nền tảng: phí pending → available
                       'commission_reversal',   -- nền tảng: hủy phí khi hoàn đơn (pending −)
                       'payout_request',        -- quán tạo lệnh rút (available −)
                       'payout_reversal',       -- Admin từ chối lệnh rút (available +)
                       'adjustment')),          -- Admin điều chỉnh có lý do (bắt buộc ghi chú)
  available_delta    bigint not null default 0,
  pending_delta      bigint not null default 0,
  available_after    bigint not null check (available_after >= 0),
  pending_after      bigint not null check (pending_after >= 0),
  order_id           uuid references public.orders (id),
  payout_id          uuid references public.payout_requests (id),
  idempotency_key    text not null unique,
  provider_ref       text,
  description        text,
  metadata           jsonb not null default '{}'::jsonb,
  created_by         uuid,
  created_at         timestamptz not null default now(),
  check (available_delta <> 0 or pending_delta <> 0)
);
create index if not exists wtx_wallet_idx on public.wallet_transactions (wallet_id, id desc);
create index if not exists wtx_order_idx on public.wallet_transactions (order_id) where order_id is not null;

-- Nhật ký webhook thô (đối soát, điều tra). Khóa (provider, event_ref) chống xử lý lặp ở tầng sự kiện.
create table if not exists public.payment_webhook_events (
  id           bigint generated always as identity primary key,
  provider     text not null,
  event_ref    text not null,
  amount       bigint,
  description  text,
  payload      jsonb not null default '{}'::jsonb,
  result       text,
  received_at  timestamptz not null default now(),
  unique (provider, event_ref)
);

-- -----------------------------------------------------------------------------
-- 3. Trigger bảo vệ
-- -----------------------------------------------------------------------------
-- 3a. Sổ cái bất biến: không ai (kể cả service_role) được sửa / xóa dòng đã ghi.
create or replace function public._ledger_immutable() returns trigger
language plpgsql as $$
begin
  raise exception using message = 'LEDGER_IMMUTABLE', errcode = 'P0001',
    detail = 'wallet_transactions chỉ được INSERT qua _ledger_post; sai sót xử lý bằng bút toán đảo (adjustment).';
end $$;
drop trigger if exists wallet_transactions_immutable on public.wallet_transactions;
create trigger wallet_transactions_immutable before update or delete on public.wallet_transactions
  for each row execute function public._ledger_immutable();
drop trigger if exists wallet_transactions_no_truncate on public.wallet_transactions;
create trigger wallet_transactions_no_truncate before truncate on public.wallet_transactions
  for each statement execute function public._ledger_immutable();

-- 3b. Số dư chỉ đổi khi _ledger_post bật cờ phiên; ví mới luôn bắt đầu từ 0.
create or replace function public._wallet_balance_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.available_balance <> 0 or new.pending_balance <> 0 then
      raise exception using message = 'WALLET_MUST_START_AT_ZERO', errcode = 'P0001';
    end if;
    return new;
  end if;
  if (new.available_balance, new.pending_balance) is distinct from (old.available_balance, old.pending_balance)
     and coalesce(current_setting('blindbag.ledger_write', true), '') <> 'on' then
    raise exception using message = 'DIRECT_BALANCE_UPDATE_FORBIDDEN', errcode = 'P0001',
      detail = 'Số dư chỉ thay đổi qua RPC ghi sổ cái.';
  end if;
  if new.kind is distinct from old.kind or new.owner_id is distinct from old.owner_id or new.store_id is distinct from old.store_id then
    raise exception using message = 'WALLET_OWNER_IMMUTABLE', errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists wallets_balance_guard on public.wallets;
create trigger wallets_balance_guard before insert or update on public.wallets
  for each row execute function public._wallet_balance_guard();
drop trigger if exists wallets_no_delete on public.wallets;
create trigger wallets_no_delete before delete or truncate on public.wallets
  for each statement execute function public._ledger_immutable();

-- 3c. Người dùng không tự nâng quyền (role) hay đổi mã ví qua bảng profiles.
create or replace function public._profiles_guard() returns trigger
language plpgsql as $$
begin
  if (new.role is distinct from old.role or new.wallet_code is distinct from old.wallet_code
      or new.deleted_at is distinct from old.deleted_at)
     and coalesce(auth.role(), '') in ('authenticated', 'anon')
     and coalesce(current_setting('blindbag.account_delete', true), '') <> 'on' then  -- chỉ delete_my_account bật cờ này
    raise exception using message = 'PROFILE_PRIVILEGED_COLUMN', errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public._profiles_guard();

-- 3d. Hồ sơ mới: cấp mã ví định danh (nội dung chuyển khoản "NAP <mã>") và tạo ví khách.
create or replace function public._gen_wallet_code() returns text
language plpgsql volatile as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; -- bỏ 0/O/1/I dễ nhầm khi gõ
  bytes bytea := gen_random_bytes(8);
  code text := '';
begin
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  return code;
end $$;

create or replace function public._profiles_bootstrap_wallet() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.wallet_code is null then
    loop
      new.wallet_code := public._gen_wallet_code();
      exit when not exists (select 1 from public.profiles where wallet_code = new.wallet_code);
    end loop;
  end if;
  return new;
end $$;
drop trigger if exists profiles_wallet_code on public.profiles;
create trigger profiles_wallet_code before insert on public.profiles
  for each row execute function public._profiles_bootstrap_wallet();

create or replace function public._profiles_create_wallet() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.wallets (kind, owner_id) values ('customer', new.id)
  on conflict (owner_id) where kind = 'customer' do nothing;
  return new;
end $$;
drop trigger if exists profiles_create_wallet on public.profiles;
create trigger profiles_create_wallet after insert on public.profiles
  for each row execute function public._profiles_create_wallet();

-- Hồ sơ có sẵn trước khi cài ví: cấp mã + tạo ví.
do $$
declare r record; c text;
begin
  for r in select id from public.profiles where wallet_code is null loop
    loop
      c := public._gen_wallet_code();
      exit when not exists (select 1 from public.profiles where wallet_code = c);
    end loop;
    update public.profiles set wallet_code = c where id = r.id;
  end loop;
end $$;
insert into public.wallets (kind, owner_id)
  select 'customer', id from public.profiles
  on conflict (owner_id) where kind = 'customer' do nothing;
insert into public.wallets (kind) values ('platform')
  on conflict (kind) where kind = 'platform' do nothing;
alter table public.profiles alter column wallet_code set not null;

-- -----------------------------------------------------------------------------
-- 4. Hàm nội bộ (KHÔNG cấp quyền cho client)
-- -----------------------------------------------------------------------------
create or replace function public._raise(p_code text, p_detail text default null)
returns void language plpgsql as $$
begin
  raise exception using message = p_code, detail = coalesce(p_detail, ''), errcode = 'P0001';
end $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- JWT còn hạn sau khi tài khoản bị xóa (tối đa ~1 giờ) cũng không gọi được RPC nào nữa.
create or replace function public._require_uid() returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v uuid := auth.uid();
begin
  if v is null then perform public._raise('NOT_AUTHENTICATED'); end if;
  if exists (select 1 from public.profiles where id = v and deleted_at is not null) then
    perform public._raise('ACCOUNT_DELETED');
  end if;
  return v;
end $$;

create or replace function public._require_store_owner(p_store_id uuid) returns uuid
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_uid uuid := public._require_uid();
begin
  if not exists (select 1 from public.stores where id = p_store_id and owner_id = v_uid) and not public.is_admin() then
    perform public._raise('NOT_STORE_OWNER');
  end if;
  return v_uid;
end $$;

create or replace function public._require_key(p_key text) returns text
language plpgsql immutable as $$
begin
  if p_key is null or p_key !~ '^[A-Za-z0-9:_-]{8,100}$' then
    perform public._raise('INVALID_IDEMPOTENCY_KEY', 'Khóa idempotency 8–100 ký tự [A-Za-z0-9:_-], tạo 1 lần cho mỗi thao tác.');
  end if;
  return p_key;
end $$;

-- Ví theo chủ — tạo nếu chưa có (ví mới luôn 0đ).
create or replace function public._customer_wallet_id(p_profile uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  insert into public.wallets (kind, owner_id) values ('customer', p_profile)
    on conflict (owner_id) where kind = 'customer' do nothing;
  select id into v from public.wallets where kind = 'customer' and owner_id = p_profile;
  return v;
end $$;

create or replace function public._merchant_wallet_id(p_store uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v uuid;
begin
  insert into public.wallets (kind, store_id) values ('merchant', p_store) on conflict (store_id) do nothing;
  select id into v from public.wallets where kind = 'merchant' and store_id = p_store;
  return v;
end $$;

create or replace function public._platform_wallet_id() returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select id from public.wallets where kind = 'platform'
$$;

-- Khóa nhiều ví theo thứ tự id cố định → hai giao dịch chạm cùng các ví không bao giờ khóa chéo nhau.
create or replace function public._lock_wallets(p_ids uuid[]) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform 1 from public.wallets where id = any (p_ids) order by id for update;
end $$;

/**
 * GHI SỔ CÁI — điểm DUY NHẤT làm thay đổi số dư.
 * Khóa ví, kiểm tra trạng thái + số dư không âm, cập nhật số dư và chèn dòng giao dịch bất biến.
 * Trùng idempotency_key → unique_violation → cả transaction của RPC bị rollback (không cộng/trừ 2 lần).
 */
create or replace function public._ledger_post(
  p_wallet_id uuid, p_type text, p_available_delta bigint, p_pending_delta bigint, p_key text,
  p_order_id uuid default null, p_payout_id uuid default null, p_description text default null,
  p_metadata jsonb default '{}'::jsonb, p_provider_ref text default null
) returns public.wallet_transactions
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  w public.wallets;
  tx public.wallet_transactions;
  v_avail bigint;
  v_pend bigint;
begin
  select * into w from public.wallets where id = p_wallet_id for update;
  if not found then perform public._raise('WALLET_NOT_FOUND'); end if;
  if w.status = 'frozen' and p_type in ('order_payment', 'payout_request') then
    perform public._raise('WALLET_FROZEN', 'Ví đang bị tạm khóa, vui lòng liên hệ hỗ trợ.');
  end if;

  v_avail := w.available_balance + coalesce(p_available_delta, 0);
  v_pend  := w.pending_balance + coalesce(p_pending_delta, 0);
  if v_avail < 0 then
    perform public._raise('INSUFFICIENT_FUNDS', json_build_object('available', w.available_balance, 'required', -p_available_delta, 'shortfall', -v_avail)::text);
  end if;
  if v_pend < 0 then
    perform public._raise('LEDGER_PENDING_NEGATIVE', p_wallet_id::text); -- lỗi hệ thống, không bao giờ được xảy ra
  end if;
  if w.kind = 'customer' and p_type = 'topup' and v_avail > public.wallet_settings('max_wallet_balance') then
    perform public._raise('WALLET_LIMIT_EXCEEDED', public.wallet_settings('max_wallet_balance')::text);
  end if;

  perform set_config('blindbag.ledger_write', 'on', true);
  update public.wallets set available_balance = v_avail, pending_balance = v_pend where id = p_wallet_id;
  perform set_config('blindbag.ledger_write', 'off', true);

  insert into public.wallet_transactions (
    wallet_id, type, available_delta, pending_delta, available_after, pending_after,
    order_id, payout_id, idempotency_key, provider_ref, description, metadata, created_by)
  values (
    p_wallet_id, p_type, coalesce(p_available_delta, 0), coalesce(p_pending_delta, 0), v_avail, v_pend,
    p_order_id, p_payout_id, p_key, p_provider_ref, p_description, coalesce(p_metadata, '{}'::jsonb), auth.uid())
  returning * into tx;
  return tx;
end $$;

-- Tách tiền một đơn: phí nền tảng làm tròn đến đồng (half-up), quán nhận phần còn lại.
create or replace function public._split_amount(p_gross bigint, p_bps integer, out platform_fee bigint, out merchant_net bigint)
language sql immutable as $$
  select (p_gross * p_bps + 5000) / 10000, p_gross - (p_gross * p_bps + 5000) / 10000
$$;

-- Ghi ký quỹ cho quán + phí nền tảng khi đơn đã được thanh toán (dùng chung cho Ví và VietQR).
create or replace function public._escrow_order(o public.orders) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  mw uuid := public._merchant_wallet_id(o.store_id);
  pw uuid := public._platform_wallet_id();
begin
  perform public._lock_wallets(array[mw, pw]);
  if o.merchant_net > 0 then
    perform public._ledger_post(mw, 'order_escrow', 0, o.merchant_net, 'escrow:' || o.id,
      o.id, null, 'Doanh thu chờ giao túi · BB' || o.order_no,
      jsonb_build_object('gross', o.gross_amount, 'fee', o.platform_fee, 'net', o.merchant_net, 'bps', o.commission_bps));
  end if;
  if o.platform_fee > 0 then
    perform public._ledger_post(pw, 'commission_escrow', 0, o.platform_fee, 'fee-escrow:' || o.id,
      o.id, null, 'Phí nền tảng chờ đối soát · BB' || o.order_no);
  end if;
end $$;

-- Đối soát 1 đơn (đã khóa dòng order bởi hàm gọi): pending → available cho quán và nền tảng.
create or replace function public._settle_order(p_order_id uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.orders;
  mw uuid;
  pw uuid := public._platform_wallet_id();
begin
  select * into o from public.orders where id = p_order_id for update;
  if o.settlement_status <> 'escrow' then return false; end if;
  mw := public._merchant_wallet_id(o.store_id);
  perform public._lock_wallets(array[mw, pw]);
  if o.merchant_net > 0 then
    perform public._ledger_post(mw, 'order_settlement', o.merchant_net, -o.merchant_net, 'settle:' || o.id,
      o.id, null, 'Đối soát đơn BB' || o.order_no || ' · tiền có thể rút');
  end if;
  if o.platform_fee > 0 then
    perform public._ledger_post(pw, 'commission_settlement', o.platform_fee, -o.platform_fee, 'fee-settle:' || o.id,
      o.id, null, 'Ghi nhận phí nền tảng · BB' || o.order_no);
  end if;
  update public.orders set settlement_status = 'settled', settled_at = now() where id = o.id;
  return true;
end $$;

/**
 * Hoàn 100% một đơn đã thanh toán về Ví BlindBag của khách + đảo ký quỹ của quán & phí nền tảng.
 * Thứ tự khóa: bag → order → wallets. Chỉ hoàn đơn chưa đối soát (settlement_status = 'escrow').
 */
create or replace function public._refund_order(p_order_id uuid, p_reason text, p_restock boolean)
returns public.orders
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_bag uuid;
  o public.orders;
  cw uuid; mw uuid; pw uuid := public._platform_wallet_id();
begin
  select bag_id into v_bag from public.orders where id = p_order_id;
  if not found then perform public._raise('ORDER_NOT_FOUND'); end if;
  perform 1 from public.bags where id = v_bag for update;
  select * into o from public.orders where id = p_order_id for update;

  if o.status = 'refunded' then return o; end if; -- gọi lại: đã hoàn rồi, không hoàn lần 2
  if o.status <> 'paid_pending_pickup' or o.settlement_status <> 'escrow' then
    perform public._raise('ORDER_NOT_REFUNDABLE', o.status || '/' || o.settlement_status);
  end if;

  cw := public._customer_wallet_id(o.customer_id);
  mw := public._merchant_wallet_id(o.store_id);
  perform public._lock_wallets(array[cw, mw, pw]);

  perform public._ledger_post(cw, 'order_refund', o.gross_amount, 0, 'refund:' || o.id,
    o.id, null, 'Hoàn 100% đơn BB' || o.order_no || ' · ' || p_reason);
  if o.merchant_net > 0 then
    perform public._ledger_post(mw, 'pending_reversal', 0, -o.merchant_net, 'reversal:' || o.id,
      o.id, null, 'Hủy doanh thu chờ · BB' || o.order_no || ' · ' || p_reason);
  end if;
  if o.platform_fee > 0 then
    perform public._ledger_post(pw, 'commission_reversal', 0, -o.platform_fee, 'fee-reversal:' || o.id,
      o.id, null, 'Hủy phí · BB' || o.order_no);
  end if;
  if p_restock then
    update public.bags set quantity = quantity + o.quantity where id = o.bag_id;
  end if;
  update public.orders
     set status = 'refunded', settlement_status = 'reversed', refunded_at = now(), refund_reason = p_reason
   where id = o.id
   returning * into o;
  return o;
end $$;

-- Giữ túi + tạo đơn (dùng chung cho 2 phương thức). Gọi khi đã khóa dòng bag.
create or replace function public._new_order(
  p_customer uuid, b public.bags, p_quantity integer, p_method text, p_status text, p_key text
) returns public.orders
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_bps integer;
  v_gross bigint;
  s record;
  o public.orders;
begin
  if not b.is_active or now() >= b.pickup_end then perform public._raise('BAG_NOT_AVAILABLE'); end if;
  if b.quantity < p_quantity then
    perform public._raise('OUT_OF_STOCK', json_build_object('remaining', b.quantity)::text);
  end if;
  select commission_bps into v_bps from public.stores where id = b.store_id;
  v_gross := b.price * p_quantity;
  select * into s from public._split_amount(v_gross, v_bps);

  update public.bags set quantity = quantity - p_quantity where id = b.id;
  insert into public.orders (
    customer_id, store_id, bag_id, quantity, unit_price, gross_amount, commission_bps, platform_fee, merchant_net,
    payment_method, status, settlement_status, pickup_end, payment_due_at, paid_at, idempotency_key)
  values (
    p_customer, b.store_id, b.id, p_quantity, b.price, v_gross, v_bps, s.platform_fee, s.merchant_net,
    p_method, p_status, 'none', b.pickup_end,
    case when p_status = 'awaiting_payment' then now() + make_interval(mins => public.wallet_settings('vietqr_hold_min')::int) end,
    case when p_status = 'paid_pending_pickup' then now() end,
    p_key)
  returning * into o;
  return o;
end $$;

create or replace function public._order_json(o public.orders, p_replayed boolean, p_balance bigint default null)
returns jsonb language sql immutable as $$
  select jsonb_build_object(
    'order_id', o.id, 'order_no', o.order_no, 'order_code', 'BB' || o.order_no, 'status', o.status,
    'payment_method', o.payment_method, 'gross_amount', o.gross_amount, 'platform_fee', o.platform_fee,
    'merchant_net', o.merchant_net, 'payment_due_at', o.payment_due_at, 'replayed', p_replayed,
    'available_balance', p_balance)
$$;

-- =============================================================================
-- 5. RPC KHÁCH HÀNG
-- =============================================================================

/**
 * Đặt túi bằng Số dư Ví BlindBag — NGUYÊN TỬ trong 1 transaction:
 *   khóa túi → (chống lặp theo khóa) → khóa ví → kiểm tra số dư ≥ tổng tiền → trừ available khách
 *   → trừ tồn kho → tạo đơn paid_pending_pickup → ghi sổ order_payment → ký quỹ cho quán (order_escrow).
 * Gọi lại với cùng p_idempotency_key trả về đơn cũ (replayed = true), không trừ tiền lần 2.
 */
create or replace function public.book_bag_with_wallet(p_bag_id uuid, p_quantity integer, p_idempotency_key text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_uid();
  v_key text := public._require_key(p_idempotency_key);
  b public.bags;
  o public.orders;
  cw uuid; mw uuid; pw uuid := public._platform_wallet_id();
  v_balance bigint;
begin
  if p_quantity is null or p_quantity < 1 or p_quantity > public.wallet_settings('max_bags_per_order') then
    perform public._raise('INVALID_QUANTITY');
  end if;

  select * into b from public.bags where id = p_bag_id for update;   -- khóa 1: túi
  if not found then perform public._raise('BAG_NOT_FOUND'); end if;

  -- Chống lặp SAU khi khóa túi: request trùng chạy song song sẽ chờ ở dòng trên rồi thấy đơn đã tạo.
  select * into o from public.orders where idempotency_key = v_key;
  if found then
    if o.customer_id <> v_uid then perform public._raise('IDEMPOTENCY_KEY_REUSED'); end if;
    select available_balance into v_balance from public.wallets where kind = 'customer' and owner_id = v_uid;
    return public._order_json(o, true, v_balance);
  end if;

  cw := public._customer_wallet_id(v_uid);
  mw := public._merchant_wallet_id(b.store_id);
  perform public._lock_wallets(array[cw, mw, pw]);                     -- khóa 2: các ví (theo id)

  select available_balance into v_balance from public.wallets where id = cw;
  if v_balance < b.price * p_quantity then
    perform public._raise('INSUFFICIENT_FUNDS', json_build_object(
      'available', v_balance, 'required', b.price * p_quantity, 'shortfall', b.price * p_quantity - v_balance)::text);
  end if;

  o := public._new_order(v_uid, b, p_quantity, 'wallet', 'paid_pending_pickup', v_key);
  perform public._ledger_post(cw, 'order_payment', -o.gross_amount, 0, v_key,
    o.id, null, 'Thanh toán túi · BB' || o.order_no);
  update public.orders set settlement_status = 'escrow' where id = o.id returning * into o;
  perform public._escrow_order(o);

  select available_balance into v_balance from public.wallets where id = cw;
  return public._order_json(o, false, v_balance);
end $$;

/**
 * Đặt túi, trả qua cổng ngoài (VietQR / MoMo): giữ túi 15 phút ở trạng thái awaiting_payment.
 * Tiền chỉ được ghi sổ khi webhook đã xác thực báo thành công (handle_bank_transfer / handle_momo_ipn).
 */
create or replace function public._create_gateway_order(p_bag_id uuid, p_quantity integer, p_idempotency_key text, p_method text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_uid();
  v_key text := public._require_key(p_idempotency_key);
  b public.bags;
  o public.orders;
begin
  if p_quantity is null or p_quantity < 1 or p_quantity > public.wallet_settings('max_bags_per_order') then
    perform public._raise('INVALID_QUANTITY');
  end if;
  select * into b from public.bags where id = p_bag_id for update;
  if not found then perform public._raise('BAG_NOT_FOUND'); end if;
  select * into o from public.orders where idempotency_key = v_key;
  if found then
    if o.customer_id <> v_uid then perform public._raise('IDEMPOTENCY_KEY_REUSED'); end if;
    return public._order_json(o, true);
  end if;
  o := public._new_order(v_uid, b, p_quantity, p_method, 'awaiting_payment', v_key);
  return public._order_json(o, false);
end $$;

-- Chuyển khoản trực tiếp VietQR: client hiện mã QR với nội dung "BB<order_no>".
create or replace function public.create_vietqr_order(p_bag_id uuid, p_quantity integer, p_idempotency_key text)
returns jsonb language sql security definer set search_path = public, pg_temp as $$
  select public._create_gateway_order(p_bag_id, p_quantity, p_idempotency_key, 'vietqr')
$$;

-- Ví MoMo: server (Edge Function momo-create, giữ secret key) tạo payUrl với orderId = "BB<order_no>", amount = gross_amount.
create or replace function public.create_momo_order(p_bag_id uuid, p_quantity integer, p_idempotency_key text)
returns jsonb language sql security definer set search_path = public, pg_temp as $$
  select public._create_gateway_order(p_bag_id, p_quantity, p_idempotency_key, 'momo')
$$;

-- Khách xác nhận đã nhận túi tại quầy → đơn picked_up → đối soát ngay tiền cho quán.
create or replace function public.confirm_order_pickup(p_order_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_uid();
  o public.orders;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.customer_id <> v_uid then perform public._raise('ORDER_NOT_FOUND'); end if;
  if o.status = 'picked_up' then return public._order_json(o, true); end if;
  if o.status <> 'paid_pending_pickup' then perform public._raise('ORDER_NOT_PICKABLE', o.status); end if;
  if o.dispute_open then perform public._raise('ORDER_IN_DISPUTE'); end if;
  update public.orders set status = 'picked_up', picked_up_at = now() where id = o.id;
  perform public._settle_order(o.id);
  select * into o from public.orders where id = o.id;
  return public._order_json(o, false);
end $$;

-- Khách báo sự cố (túi không đúng, quán không giao…) → chặn tự đối soát, chờ Admin xử lý.
-- "Nhờ Shipper lấy hộ": khách báo quán sẽ có tài xế đến lấy (hoặc đổi lại tự đến). Không đổi tiền, không đổi trạng thái đơn.
create or replace function public.set_order_pickup_method(p_order_id uuid, p_method text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_uid();
  o public.orders;
begin
  if p_method not in ('self', 'shipper') then perform public._raise('INVALID_PICKUP_METHOD'); end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.customer_id <> v_uid then perform public._raise('ORDER_NOT_FOUND'); end if;
  if o.status <> 'paid_pending_pickup' then perform public._raise('ORDER_NOT_PICKABLE', o.status); end if;
  update public.orders set pickup_method = p_method where id = o.id returning * into o;
  return public._order_json(o, false) || jsonb_build_object('pickup_method', o.pickup_method);
end $$;

create or replace function public.open_order_dispute(p_order_id uuid, p_reason text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_uid();
  o public.orders;
begin
  if p_reason is null or char_length(btrim(p_reason)) < 5 then perform public._raise('DISPUTE_REASON_REQUIRED'); end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found or o.customer_id <> v_uid then perform public._raise('ORDER_NOT_FOUND'); end if;
  if o.settlement_status <> 'escrow' or o.status <> 'paid_pending_pickup' then perform public._raise('DISPUTE_WINDOW_CLOSED'); end if;
  update public.orders set dispute_open = true, dispute_reason = left(btrim(p_reason), 500) where id = o.id returning * into o;
  return public._order_json(o, false);
end $$;

-- =============================================================================
-- 6. RPC CỬA HÀNG
-- =============================================================================

-- Quán hủy 1 đơn → hoàn 100% về ví khách, đảo doanh thu chờ.
create or replace function public.merchant_refund_order(p_order_id uuid, p_restock boolean default false, p_reason text default 'Cửa hàng hủy suất')
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_store uuid;
  o public.orders;
begin
  select store_id into v_store from public.orders where id = p_order_id;
  if not found then perform public._raise('ORDER_NOT_FOUND'); end if;
  perform public._require_store_owner(v_store);
  o := public._refund_order(p_order_id, left(coalesce(nullif(btrim(p_reason), ''), 'Cửa hàng hủy suất'), 200), coalesce(p_restock, false));
  return public._order_json(o, false);
end $$;

/**
 * Quán báo "Hết hàng hôm nay": tồn kho về 0, hoàn TỰ ĐỘNG 100% mọi đơn đã thanh toán đang chờ nhận
 * của suất này về Ví khách (order_refund) và hủy các đơn VietQR đang giữ chỗ chưa chuyển khoản.
 */
create or replace function public.report_bag_sold_out(p_bag_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  b public.bags;
  r record;
  v_count integer := 0;
  v_amount bigint := 0;
begin
  select * into b from public.bags where id = p_bag_id for update;     -- khóa túi trước (bags → orders → wallets)
  if not found then perform public._raise('BAG_NOT_FOUND'); end if;
  perform public._require_store_owner(b.store_id);

  update public.bags set quantity = 0 where id = b.id;
  update public.orders set status = 'cancelled'
   where bag_id = b.id and status = 'awaiting_payment';

  for r in
    select id, gross_amount from public.orders
     where bag_id = b.id and status = 'paid_pending_pickup' and settlement_status = 'escrow'
     order by created_at
  loop
    perform public._refund_order(r.id, 'Cửa hàng báo hết suất', false);
    v_count := v_count + 1;
    v_amount := v_amount + r.gross_amount;
  end loop;
  return jsonb_build_object('bag_id', b.id, 'refunded_orders', v_count, 'refunded_amount', v_amount);
end $$;

create or replace function public.upsert_merchant_bank_account(
  p_store_id uuid, p_bank_bin text, p_bank_name text, p_account_number text, p_account_holder text)
returns public.merchant_bank_accounts
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_store_owner(p_store_id);
  v_holder text := upper(regexp_replace(btrim(coalesce(p_account_holder, '')), '\s+', ' ', 'g'));
  v_number text := regexp_replace(coalesce(p_account_number, ''), '\s', '', 'g');
  row public.merchant_bank_accounts;
begin
  if coalesce(p_bank_bin, '') !~ '^[0-9]{6}$' or char_length(btrim(coalesce(p_bank_name, ''))) < 2 then
    perform public._raise('INVALID_BANK');
  end if;
  if v_number !~ '^[0-9]{6,19}$' then perform public._raise('INVALID_ACCOUNT_NUMBER'); end if;
  if v_holder !~ '^[A-Z ]{2,80}$' then perform public._raise('INVALID_ACCOUNT_HOLDER'); end if;

  insert into public.merchant_bank_accounts (store_id, bank_bin, bank_name, account_number, account_holder, updated_by, updated_at)
  values (p_store_id, p_bank_bin, btrim(p_bank_name), v_number, v_holder, v_uid, now())
  on conflict (store_id) do update
    set bank_bin = excluded.bank_bin, bank_name = excluded.bank_name, account_number = excluded.account_number,
        account_holder = excluded.account_holder, updated_by = excluded.updated_by, updated_at = now()
  returning * into row;
  return row;
end $$;

/**
 * Quán tạo lệnh rút: khóa ví → trừ NGAY available_balance (payout_request) → lệnh 'pending' chờ Admin.
 * Gọi lại cùng khóa → trả về lệnh cũ.
 */
create or replace function public.request_merchant_payout(p_store_id uuid, p_amount bigint, p_idempotency_key text)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_store_owner(p_store_id);
  v_key text := public._require_key(p_idempotency_key);
  bank public.merchant_bank_accounts;
  mw uuid;
  p public.payout_requests;
  tx public.wallet_transactions;
begin
  if p_amount is null or p_amount < public.wallet_settings('min_payout') then
    perform public._raise('PAYOUT_BELOW_MINIMUM', public.wallet_settings('min_payout')::text);
  end if;
  if p_amount > public.wallet_settings('max_payout') then
    perform public._raise('PAYOUT_ABOVE_MAXIMUM', public.wallet_settings('max_payout')::text);
  end if;
  select * into bank from public.merchant_bank_accounts where store_id = p_store_id;
  if not found then perform public._raise('BANK_ACCOUNT_REQUIRED'); end if;

  mw := public._merchant_wallet_id(p_store_id);
  perform public._lock_wallets(array[mw]);

  select * into p from public.payout_requests where idempotency_key = v_key;
  if found then
    if p.store_id <> p_store_id then perform public._raise('IDEMPOTENCY_KEY_REUSED'); end if;
    return to_jsonb(p) || jsonb_build_object('replayed', true);
  end if;

  insert into public.payout_requests (store_id, wallet_id, amount, bank_bin, bank_name, account_number, account_holder, idempotency_key, requested_by)
  values (p_store_id, mw, p_amount, bank.bank_bin, bank.bank_name, bank.account_number, bank.account_holder, v_key, v_uid)
  returning * into p;
  tx := public._ledger_post(mw, 'payout_request', -p_amount, 0, v_key, null, p.id,
    'Lệnh rút RT' || p.payout_no || ' về ' || bank.bank_name || ' ••' || right(bank.account_number, 4));
  return to_jsonb(p) || jsonb_build_object('replayed', false, 'available_balance', tx.available_after);
end $$;

-- =============================================================================
-- 7. RPC ADMIN / HỆ THỐNG
-- =============================================================================

-- Admin duyệt (đã chuyển khoản) hoặc từ chối (hoàn lại available_balance) lệnh rút.
create or replace function public.admin_review_payout(p_payout_id uuid, p_approve boolean, p_note text default null, p_bank_reference text default null)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_uid();
  p public.payout_requests;
begin
  if not public.is_admin() then perform public._raise('ADMIN_ONLY'); end if;
  select * into p from public.payout_requests where id = p_payout_id;
  if not found then perform public._raise('PAYOUT_NOT_FOUND'); end if;
  perform public._lock_wallets(array[p.wallet_id]);                   -- wallets → payout_requests
  select * into p from public.payout_requests where id = p_payout_id for update;
  if p.status <> 'pending' then return to_jsonb(p) || jsonb_build_object('replayed', true); end if;

  if p_approve then
    if coalesce(btrim(p_bank_reference), '') = '' then perform public._raise('BANK_REFERENCE_REQUIRED'); end if;
    update public.payout_requests
       set status = 'paid', reviewed_by = v_uid, reviewed_at = now(), review_note = p_note, bank_reference = btrim(p_bank_reference)
     where id = p.id returning * into p;
  else
    if coalesce(btrim(p_note), '') = '' then perform public._raise('REJECT_REASON_REQUIRED'); end if;
    perform public._ledger_post(p.wallet_id, 'payout_reversal', p.amount, 0, 'payout-reversal:' || p.id,
      null, p.id, 'Hoàn lệnh rút RT' || p.payout_no || ' bị từ chối: ' || btrim(p_note));
    update public.payout_requests
       set status = 'rejected', reviewed_by = v_uid, reviewed_at = now(), review_note = btrim(p_note)
     where id = p.id returning * into p;
  end if;
  return to_jsonb(p) || jsonb_build_object('replayed', false);
end $$;

-- Đối soát 1 đơn cho quán (Admin/hệ thống): đơn đã nhận túi, hoặc đã quá khung nhận + ân hạn và không khiếu nại.
create or replace function public.settle_order_to_merchant_wallet(p_order_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o public.orders;
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin() then perform public._raise('ADMIN_ONLY'); end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then perform public._raise('ORDER_NOT_FOUND'); end if;
  if o.settlement_status = 'settled' then return public._order_json(o, true); end if;
  if o.settlement_status <> 'escrow' then perform public._raise('ORDER_NOT_SETTLEABLE', o.settlement_status); end if;
  if o.dispute_open then perform public._raise('ORDER_IN_DISPUTE'); end if;
  if o.status = 'paid_pending_pickup' then
    if now() < o.pickup_end + make_interval(mins => public.wallet_settings('settle_grace_min')::int) then
      perform public._raise('PICKUP_WINDOW_NOT_OVER');
    end if;
    update public.orders set status = 'expired' where id = o.id;
  elsif o.status <> 'picked_up' then
    perform public._raise('ORDER_NOT_SETTLEABLE', o.status);
  end if;
  perform public._settle_order(o.id);
  select * into o from public.orders where id = o.id;
  return public._order_json(o, false);
end $$;

-- Cron (pg_cron mỗi 5 phút): đối soát mọi đơn quá giờ nhận + ân hạn mà không khiếu nại.
create or replace function public.settle_due_orders(p_limit integer default 500)
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select id from public.orders
     where status = 'paid_pending_pickup' and settlement_status = 'escrow' and not dispute_open
       and pickup_end + make_interval(mins => public.wallet_settings('settle_grace_min')::int) < now()
     order by pickup_end
     limit p_limit
     for update skip locked                      -- nhiều worker chạy song song không xử lý trùng
  loop
    update public.orders set status = 'expired' where id = r.id;
    perform public._settle_order(r.id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Cron: nhả túi của đơn VietQR / MoMo quá hạn thanh toán.
create or replace function public.release_expired_vietqr_holds()
returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select o.id, o.bag_id, o.quantity from public.orders o
     where o.status = 'awaiting_payment' and o.payment_due_at < now()
     order by o.bag_id
  loop
    perform 1 from public.bags where id = r.bag_id for update;
    update public.orders set status = 'cancelled' where id = r.id and status = 'awaiting_payment';
    if found then
      update public.bags set quantity = quantity + r.quantity where id = r.bag_id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

/**
 * Ghi nhận tiền từ cổng thanh toán cho đơn BB<order_no> (khóa bag → order → wallets).
 * Đúng đơn đang chờ & đúng số tiền → đơn đã thanh toán + ký quỹ cho quán.
 * Đơn đã hết hạn / đã trả / sai số tiền → cộng toàn bộ vào ví khách để không mất tiền.
 */
create or replace function public._apply_order_payment(
  p_order_no bigint, p_amount bigint, p_key text, p_provider text, p_provider_ref text)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_bag uuid;
  o public.orders;
  cw uuid;
begin
  select bag_id into v_bag from public.orders where order_no = p_order_no;
  if v_bag is null then return 'unmatched_order'; end if;
  perform 1 from public.bags where id = v_bag for update;
  select * into o from public.orders where order_no = p_order_no for update;
  if o.status = 'awaiting_payment' and p_amount = o.gross_amount then
    update public.orders set status = 'paid_pending_pickup', paid_at = now(), settlement_status = 'escrow'
     where id = o.id returning * into o;
    perform public._escrow_order(o);
    return 'order_paid';
  end if;
  cw := public._customer_wallet_id(o.customer_id);
  perform public._ledger_post(cw, 'topup', p_amount, 0, p_key, o.id, null,
    'Tiền trả cho BB' || o.order_no || ' qua ' || p_provider || ' được cộng vào ví (đơn ' || o.status || ')', '{}'::jsonb, p_provider_ref);
  return 'order_mismatch_credited_to_wallet';
end $$;

/**
 * WEBHOOK NGÂN HÀNG / PayOS (chỉ service_role — gọi từ Edge Function đã xác thực chữ ký).
 * Nội dung chuyển khoản quyết định đích:
 *   "NAP <mã ví 8 ký tự>"  → nạp tiền vào Ví khách (topup)
 *   "BB<order_no>"          → thanh toán đơn VietQR; sai số tiền / đơn đã hết hạn → cộng vào ví khách để không mất tiền
 * Idempotent theo (provider, provider_ref): webhook bắn lại trả về kết quả cũ.
 */
create or replace function public.handle_bank_transfer(
  p_provider text, p_provider_ref text, p_amount bigint, p_description text, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_desc text := upper(coalesce(p_description, ''));
  v_key text := 'bank:' || p_provider || ':' || p_provider_ref;
  v_code text;
  v_no bigint;
  v_profile uuid;
  cw uuid;
  tx public.wallet_transactions;
  v_result text;
begin
  if coalesce(p_provider, '') = '' or coalesce(p_provider_ref, '') = '' then perform public._raise('INVALID_WEBHOOK'); end if;
  if p_amount is null or p_amount <= 0 then perform public._raise('INVALID_AMOUNT'); end if;

  insert into public.payment_webhook_events (provider, event_ref, amount, description, payload)
  values (p_provider, p_provider_ref, p_amount, p_description, coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, event_ref) do nothing;
  if not found then
    select result into v_result from public.payment_webhook_events where provider = p_provider and event_ref = p_provider_ref;
    return jsonb_build_object('replayed', true, 'result', v_result);
  end if;

  v_code := substring(v_desc from 'NAP\s*([23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8})');
  v_no   := substring(v_desc from 'BB\s*([0-9]{6,12})')::bigint;

  if v_code is not null then
    select id into v_profile from public.profiles where wallet_code = v_code;
    if v_profile is null then
      v_result := 'unmatched_wallet_code';
    else
      if p_amount < public.wallet_settings('min_topup') then v_result := 'topup_below_minimum';
      else
        cw := public._customer_wallet_id(v_profile);
        tx := public._ledger_post(cw, 'topup', p_amount, 0, v_key, null, null,
          'Nạp tiền qua ' || p_provider, jsonb_build_object('description', p_description), p_provider_ref);
        v_result := 'topup_credited';
      end if;
    end if;
  elsif v_no is not null then
    v_result := public._apply_order_payment(v_no, p_amount, v_key, p_provider, p_provider_ref);
  else
    v_result := 'unmatched_description';  -- chờ Admin đối soát thủ công
  end if;

  update public.payment_webhook_events set result = v_result where provider = p_provider and event_ref = p_provider_ref;
  return jsonb_build_object('replayed', false, 'result', v_result);
end $$;

/**
 * IPN của MoMo (chỉ service_role — gọi từ Edge Function momo-ipn đã xác thực chữ ký HMAC-SHA256).
 * resultCode = 0 → thanh toán thành công cho đơn "BB<order_no>". Idempotent theo transId.
 */
create or replace function public.handle_momo_ipn(
  p_order_no bigint, p_amount bigint, p_trans_id text, p_result_code integer, p_payload jsonb default '{}'::jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_result text;
begin
  if coalesce(p_trans_id, '') = '' or p_order_no is null then perform public._raise('INVALID_WEBHOOK'); end if;
  if p_amount is null or p_amount <= 0 then perform public._raise('INVALID_AMOUNT'); end if;

  insert into public.payment_webhook_events (provider, event_ref, amount, description, payload)
  values ('momo', p_trans_id, p_amount, 'BB' || p_order_no, coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, event_ref) do nothing;
  if not found then
    select result into v_result from public.payment_webhook_events where provider = 'momo' and event_ref = p_trans_id;
    return jsonb_build_object('replayed', true, 'result', v_result);
  end if;

  if p_result_code <> 0 then
    v_result := 'payment_failed';   -- khách hủy / lỗi: không ghi tiền, đơn sẽ được nhả khi hết hạn giữ chỗ
  else
    v_result := public._apply_order_payment(p_order_no, p_amount, 'momo:' || p_trans_id, 'momo', p_trans_id);
  end if;
  update public.payment_webhook_events set result = v_result where provider = 'momo' and event_ref = p_trans_id;
  return jsonb_build_object('replayed', false, 'result', v_result);
end $$;

create or replace function public.admin_set_wallet_status(p_wallet_id uuid, p_status text)
returns public.wallets
language plpgsql security definer set search_path = public, pg_temp as $$
declare w public.wallets;
begin
  if not public.is_admin() then perform public._raise('ADMIN_ONLY'); end if;
  if p_status not in ('active', 'frozen') then perform public._raise('INVALID_STATUS'); end if;
  update public.wallets set status = p_status where id = p_wallet_id returning * into w;
  if not found then perform public._raise('WALLET_NOT_FOUND'); end if;
  return w;
end $$;

-- =============================================================================
-- 8. ĐỐI SOÁT: số dư phải bằng tổng biến động trong sổ cái (security_invoker → tuân theo RLS)
-- =============================================================================
create or replace view public.wallet_reconciliation with (security_invoker = true) as
select w.id as wallet_id, w.kind, w.store_id, w.owner_id,
       w.available_balance, coalesce(sum(t.available_delta), 0) as ledger_available,
       w.pending_balance,   coalesce(sum(t.pending_delta), 0)   as ledger_pending,
       w.available_balance = coalesce(sum(t.available_delta), 0)
         and w.pending_balance = coalesce(sum(t.pending_delta), 0) as balanced
  from public.wallets w
  left join public.wallet_transactions t on t.wallet_id = w.id
 group by w.id;

-- Doanh thu từng đơn cho màn Ví cửa hàng: giá bán, phí nền tảng, thực nhận, trạng thái tiền.
create or replace view public.merchant_order_earnings with (security_invoker = true) as
select o.id as order_id, 'BB' || o.order_no as order_code, o.store_id, o.bag_id, b.name as bag_name, o.quantity,
       o.gross_amount, o.commission_bps, o.platform_fee, o.merchant_net,
       o.payment_method, o.status, o.settlement_status, o.created_at, o.settled_at, o.refunded_at
  from public.orders o join public.bags b on b.id = o.bag_id
 where o.status <> 'awaiting_payment' and o.status <> 'cancelled';

-- =============================================================================
-- 9. RLS — chỉ SELECT dữ liệu của chính mình; client không có quyền ghi
-- =============================================================================
alter table public.profiles               enable row level security;
alter table public.stores                 enable row level security;
alter table public.bags                   enable row level security;
alter table public.orders                 enable row level security;
alter table public.wallets                enable row level security;
alter table public.wallet_transactions    enable row level security;
alter table public.merchant_bank_accounts enable row level security;
alter table public.payout_requests        enable row level security;
alter table public.payment_webhook_events enable row level security;

-- Không dùng FORCE RLS: các RPC SECURITY DEFINER chạy dưới quyền chủ bảng và phải đọc/ghi được mọi ví.
-- Client (anon/authenticated) luôn bị RLS lọc và không có quyền ghi.

-- Thu hồi toàn bộ quyền ghi từ client; chỉ cấp SELECT, phần còn lại do RLS lọc.
revoke all on public.wallets, public.wallet_transactions, public.merchant_bank_accounts, public.payout_requests,
              public.payment_webhook_events, public.orders, public.wallet_reconciliation, public.merchant_order_earnings
  from anon, authenticated;
revoke insert, update, delete, truncate on public.profiles, public.stores, public.bags from anon, authenticated;
grant select on public.wallets, public.wallet_transactions, public.merchant_bank_accounts, public.payout_requests,
                public.orders, public.wallet_reconciliation, public.merchant_order_earnings to authenticated;
grant select on public.stores, public.bags to anon, authenticated;
grant select on public.profiles to authenticated;
grant all on all tables in schema public to service_role;

-- Hàm hỗ trợ RLS (security definer → tránh đệ quy policy khi tra stores).
create or replace function public.owns_store(p_store_id uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.stores where id = p_store_id and owner_id = auth.uid())
$$;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists stores_public_read on public.stores;
create policy stores_public_read on public.stores for select to anon, authenticated using (true);
drop policy if exists bags_public_read on public.bags;
create policy bags_public_read on public.bags for select to anon, authenticated using (is_active or public.owns_store(store_id));

drop policy if exists orders_select_party on public.orders;
create policy orders_select_party on public.orders for select to authenticated
  using (customer_id = auth.uid() or public.owns_store(store_id) or public.is_admin());

drop policy if exists wallets_select_own on public.wallets;
create policy wallets_select_own on public.wallets for select to authenticated
  using ((kind = 'customer' and owner_id = auth.uid())
      or (kind = 'merchant' and public.owns_store(store_id))
      or public.is_admin());

drop policy if exists wtx_select_own on public.wallet_transactions;
create policy wtx_select_own on public.wallet_transactions for select to authenticated
  using (exists (
    select 1 from public.wallets w
     where w.id = wallet_id
       and ((w.kind = 'customer' and w.owner_id = auth.uid())
         or (w.kind = 'merchant' and public.owns_store(w.store_id))
         or public.is_admin())));

drop policy if exists bank_select_owner on public.merchant_bank_accounts;
create policy bank_select_owner on public.merchant_bank_accounts for select to authenticated
  using (public.owns_store(store_id) or public.is_admin());

drop policy if exists payout_select_owner on public.payout_requests;
create policy payout_select_owner on public.payout_requests for select to authenticated
  using (public.owns_store(store_id) or public.is_admin());
-- payment_webhook_events: không có policy → chỉ service_role/admin DB đọc được.
-- Không có policy INSERT/UPDATE/DELETE nào cho anon/authenticated trên mọi bảng ví → mọi lệnh ghi trực tiếp đều bị từ chối.

-- =============================================================================
-- 10. Quyền EXECUTE: mặc định thu hồi hết, chỉ mở đúng RPC cần thiết
-- =============================================================================
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.book_bag_with_wallet(uuid, integer, text),
  public.create_vietqr_order(uuid, integer, text),
  public.create_momo_order(uuid, integer, text),
  public.confirm_order_pickup(uuid),
  public.set_order_pickup_method(uuid, text),
  public.open_order_dispute(uuid, text),
  public.merchant_refund_order(uuid, boolean, text),
  public.report_bag_sold_out(uuid),
  public.upsert_merchant_bank_account(uuid, text, text, text, text),
  public.request_merchant_payout(uuid, bigint, text),
  public.admin_review_payout(uuid, boolean, text, text),
  public.admin_set_wallet_status(uuid, text),
  public.settle_order_to_merchant_wallet(uuid),
  public.is_admin(),
  public.owns_store(uuid),
  public.wallet_settings(text)
to authenticated;

grant execute on function
  public.handle_bank_transfer(text, text, bigint, text, jsonb),
  public.handle_momo_ipn(bigint, bigint, text, integer, jsonb),
  public.settle_due_orders(integer),
  public.release_expired_vietqr_holds(),
  public.settle_order_to_merchant_wallet(uuid)
to service_role;

-- Hàm trigger dùng trong policy / trigger vẫn chạy được vì được gọi bởi chủ sở hữu.
-- Các hàm _* (nội bộ) KHÔNG cấp cho anon/authenticated: client không gọi được _ledger_post qua PostgREST.

commit;

-- =============================================================================
-- 11. Lịch chạy định kỳ (bật extension pg_cron trong Supabase Dashboard → Database → Extensions)
-- =============================================================================
-- select cron.schedule('blindbag-settle-due',   '*/5 * * * *', $$select public.settle_due_orders()$$);
-- select cron.schedule('blindbag-release-holds', '* * * * *',   $$select public.release_expired_vietqr_holds()$$);
-- Kiểm tra đối soát hằng ngày (phải trả về 0 dòng):
--   select * from public.wallet_reconciliation where not balanced;
