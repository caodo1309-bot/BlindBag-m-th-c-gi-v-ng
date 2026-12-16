-- =============================================================================
-- BlindBag · Thiết bị nhận thông báo đẩy + Xóa vĩnh viễn tài khoản
-- (App Store Guideline 5.1.1(v), Google Play "Account deletion", Nghị định 13/2023/NĐ-CP)
--
-- Chạy SAU supabase/wallet_schema.sql (cần profiles, orders, wallets, stores, payout_requests).
-- Chạy lại nhiều lần an toàn (idempotent).
--
-- Nguyên tắc xóa:
--   * Chặn nếu còn tiền hoặc nghĩa vụ đang mở: đơn chờ thanh toán / chờ nhận / đang ký quỹ (escrow),
--     số dư ví khách > 0, ví cửa hàng còn tiền, lệnh rút đang chờ duyệt.
--   * Dữ liệu cá nhân: XÓA (user_devices, tài khoản ngân hàng cửa hàng, auth.users + identities + sessions)
--     hoặc ẨN DANH (profiles: họ tên, mã ví → NULL, đánh dấu deleted_at).
--   * Chứng từ tài chính (orders, wallet_transactions, payout_requests) GIỮ LẠI vì nghĩa vụ kế toán/thuế,
--     nhưng chỉ còn trỏ tới một hồ sơ ẩn danh, không còn thông tin nhận dạng.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Hồ sơ không còn bị xóa dây chuyền theo auth.users
--    (orders/wallets tham chiếu profiles → nếu cascade, xóa auth user sẽ lỗi khóa ngoại hoặc mất chứng từ).
-- -----------------------------------------------------------------------------
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.profiles'::regclass and contype = 'f' and confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.profiles drop constraint %I', c);
  end loop;
end $$;

alter table public.profiles add column if not exists deleted_at timestamptz;

-- Ẩn danh một hồ sơ (dùng chung cho delete_my_account và khi Admin xóa user trong Dashboard).
-- Bổ sung vào đây mọi cột cá nhân khác của bảng profiles thật (avatar_url, phone, email, birthday…).
create or replace function public._anonymize_profile(p_uid uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform set_config('blindbag.account_delete', 'on', true);
  update public.profiles
     set full_name = null,
         -- Mã ví bị thay bằng giá trị không bao giờ khớp mẫu "NAP <8 ký tự in hoa>" → chuyển khoản tới mã cũ
         -- rơi vào hàng chờ đối soát thủ công thay vì cộng vào ví đã xóa (cột NOT NULL + UNIQUE nên không để NULL).
         wallet_code = 'deleted-' || replace(p_uid::text, '-', ''),
         deleted_at = coalesce(deleted_at, now())
   where id = p_uid;
  perform set_config('blindbag.account_delete', '', true);
  delete from public.user_devices where user_id = p_uid;
  update public.wallets set status = 'frozen', updated_at = now()
   where kind = 'customer' and owner_id = p_uid and status <> 'frozen';
end $$;

-- -----------------------------------------------------------------------------
-- 2. Thiết bị nhận thông báo đẩy (FCM / APNs token) — nhắc "còn 15 phút hết giờ nhận túi"
-- -----------------------------------------------------------------------------
create table if not exists public.user_devices (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  device_token  text not null unique check (char_length(device_token) between 20 and 4096),
  platform      text not null check (platform in ('ios', 'android', 'web')),
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);
create index if not exists user_devices_user_idx on public.user_devices (user_id);

alter table public.user_devices enable row level security;
drop policy if exists user_devices_own_read on public.user_devices;
create policy user_devices_own_read on public.user_devices for select to authenticated using (user_id = auth.uid());
revoke all on public.user_devices from anon, authenticated;
grant select on public.user_devices to authenticated;
grant all on public.user_devices to service_role;  -- Edge Function gửi thông báo đọc token

-- Đăng ký / làm mới token của máy đang đăng nhập. Một token chỉ thuộc 1 người: máy đổi tài khoản → chuyển chủ.
create or replace function public.register_device(p_token text, p_platform text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := public._require_uid();
  v_token text := btrim(coalesce(p_token, ''));
begin
  if char_length(v_token) not between 20 and 4096 or v_token !~ '^[A-Za-z0-9:_.\-]+$' then
    perform public._raise('INVALID_DEVICE_TOKEN');
  end if;
  if p_platform not in ('ios', 'android', 'web') then perform public._raise('INVALID_PLATFORM'); end if;
  insert into public.user_devices (user_id, device_token, platform)
  values (v_uid, v_token, p_platform)
  on conflict (device_token) do update
    set user_id = excluded.user_id, platform = excluded.platform, last_seen_at = now();
  return jsonb_build_object('registered', true, 'platform', p_platform);
end $$;

-- Đăng xuất trên một máy: gỡ token của chính mình.
create or replace function public.unregister_device(p_token text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid uuid := public._require_uid(); n integer;
begin
  delete from public.user_devices where device_token = p_token and user_id = v_uid;
  get diagnostics n = row_count;
  return jsonb_build_object('removed', n > 0);
end $$;

-- -----------------------------------------------------------------------------
-- 3. Xóa vĩnh viễn tài khoản
-- -----------------------------------------------------------------------------
/**
 * delete_my_account('XOA'):
 *   Lỗi nghiệp vụ (message = mã lỗi, detail = hướng dẫn tiếng Việt cho người dùng):
 *     CONFIRMATION_REQUIRED      chưa gõ đúng "XOA"
 *     ACCOUNT_HAS_ACTIVE_ORDERS  còn đơn chờ thanh toán / chờ nhận / đang trong thời gian khiếu nại
 *     WALLET_HAS_BALANCE         Ví BlindBag còn số dư (dùng hết hoặc yêu cầu hoàn về ngân hàng)
 *     STORE_HAS_BALANCE          ví cửa hàng còn tiền chờ đối soát / có thể rút
 *     PAYOUT_PENDING             còn lệnh rút tiền cửa hàng chờ duyệt
 *   Thành công: ẩn danh hồ sơ, xóa thiết bị, khóa ví, ngừng bán túi của cửa hàng, xóa tài khoản ngân hàng
 *   nhận tiền và xóa auth.users (Supabase tự xóa identities, sessions, refresh tokens theo cascade).
 */
create or replace function public.delete_my_account(p_confirm text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid     uuid := public._require_uid();
  v_wallet  public.wallets;
  v_stores  uuid[];
  v_store_wallets uuid[];
  n         integer;
  v_amount  bigint;
begin
  if upper(btrim(coalesce(p_confirm, ''))) <> 'XOA' then
    perform public._raise('CONFIRMATION_REQUIRED', 'Gõ XOA để xác nhận xóa vĩnh viễn tài khoản.');
  end if;

  select coalesce(array_agg(id order by id), '{}') into v_stores from public.stores where owner_id = v_uid;
  select coalesce(array_agg(id order by id), '{}') into v_store_wallets
    from public.wallets where kind = 'merchant' and store_id = any (v_stores);

  -- Thứ tự khóa như mọi RPC khác (đơn → ví theo id) để không deadlock:
  -- 1) các đơn còn mở của mình; 2) ví khách + ví cửa hàng. Ví khách bị khóa (frozen) NGAY trong transaction
  -- này nên không đơn mới nào thanh toán bằng ví chen vào giữa lúc kiểm tra và lúc xóa (gặp WALLET_FROZEN);
  -- nếu kiểm tra không đạt, lỗi bên dưới rollback luôn việc khóa ví.
  perform 1 from public.orders where customer_id = v_uid
    and (status in ('awaiting_payment', 'paid_pending_pickup') or settlement_status = 'escrow')
    order by id for update;
  perform public._lock_wallets(array_append(v_store_wallets, public._customer_wallet_id(v_uid)));
  select * into v_wallet from public.wallets where kind = 'customer' and owner_id = v_uid;
  update public.wallets set status = 'frozen', updated_at = now() where id = v_wallet.id;

  select count(*) into n from public.orders
   where customer_id = v_uid
     and (status in ('awaiting_payment', 'paid_pending_pickup') or settlement_status = 'escrow' or dispute_open);
  if n > 0 then
    perform public._raise('ACCOUNT_HAS_ACTIVE_ORDERS',
      format('Bạn còn %s đơn chưa hoàn tất. Hãy nhận túi hoặc chờ cửa hàng xử lý xong rồi xóa tài khoản.', n));
  end if;

  if v_wallet.available_balance > 0 or v_wallet.pending_balance > 0 then
    perform public._raise('WALLET_HAS_BALANCE',
      format('Ví BlindBag còn %s đ. Hãy dùng hết số dư hoặc yêu cầu hoàn về tài khoản ngân hàng trước khi xóa.',
             to_char(v_wallet.available_balance + v_wallet.pending_balance, 'FM999G999G999G999')));
  end if;

  select coalesce(sum(available_balance + pending_balance), 0) into v_amount
    from public.wallets where id = any (v_store_wallets);
  if v_amount > 0 then
    perform public._raise('STORE_HAS_BALANCE',
      format('Cửa hàng của bạn còn %s đ chờ đối soát hoặc chưa rút. Hãy rút hết tiền trước khi xóa tài khoản.',
             to_char(v_amount, 'FM999G999G999G999')));
  end if;

  if exists (select 1 from public.payout_requests where store_id = any (v_stores) and status = 'pending') then
    perform public._raise('PAYOUT_PENDING', 'Còn lệnh rút tiền đang chờ duyệt. Vui lòng đợi xử lý xong.');
  end if;

  -- Cửa hàng: ngừng bán, khóa ví, xóa tài khoản ngân hàng nhận tiền (lệnh rút cũ đã chụp lại thông tin để đối soát).
  update public.bags set is_active = false where store_id = any (v_stores) and is_active;
  update public.wallets set status = 'frozen', updated_at = now() where id = any (v_store_wallets);
  delete from public.merchant_bank_accounts where store_id = any (v_stores);

  perform public._anonymize_profile(v_uid);
  delete from auth.users where id = v_uid;

  return jsonb_build_object('deleted', true, 'stores_closed', coalesce(array_length(v_stores, 1), 0));
end $$;

-- Admin xóa user trong Supabase Dashboard (không qua RPC) → vẫn ẩn danh hồ sơ thay vì để lại dữ liệu cá nhân.
create or replace function public._on_auth_user_deleted() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform public._anonymize_profile(old.id);
  return old;
end $$;
drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted after delete on auth.users
  for each row execute function public._on_auth_user_deleted();

-- -----------------------------------------------------------------------------
-- 4. Quyền gọi
-- -----------------------------------------------------------------------------
revoke execute on function public._anonymize_profile(uuid) from public, anon, authenticated;
revoke execute on function public._on_auth_user_deleted() from public, anon, authenticated;
revoke execute on function public.register_device(text, text) from public, anon;
revoke execute on function public.unregister_device(text) from public, anon;
revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.register_device(text, text) to authenticated;
grant execute on function public.unregister_device(text) to authenticated;
grant execute on function public.delete_my_account(text) to authenticated;
