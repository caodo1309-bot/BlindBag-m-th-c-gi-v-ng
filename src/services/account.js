// Gọi RPC xóa tài khoản trên Supabase (bản thật). Bản demo không có đăng nhập/máy chủ nên
// AccountSettingsModal chỉ xóa dữ liệu trên thiết bị; khi nối backend, gọi deleteMyAccountRemote trước.
const supabaseUrl = () => String(import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const supabaseAnonKey = () => String(import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/** Đã cấu hình backend thật chưa (URL + anon key công khai). */
export const hasAccountBackend = () => !!(supabaseUrl() && supabaseAnonKey());

/**
 * delete_my_account(p_confirm := 'XOA'). Máy chủ tự kiểm tra đơn đang chờ nhận / số dư > 0 và trả lỗi
 * ACCOUNT_HAS_ACTIVE_ORDERS, WALLET_HAS_BALANCE, STORE_HAS_BALANCE… (xem supabase/account_deletion_rpc.sql).
 * @returns {Promise<{ok:true} | {ok:false, code:string}>}
 */
export async function deleteMyAccountRemote(accessToken) {
  if (!hasAccountBackend() || !accessToken) return { ok: false, code: 'NOT_SIGNED_IN' };
  try {
    const res = await fetch(`${supabaseUrl()}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: supabaseAnonKey(), Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_confirm: 'XOA' }),
    });
    if (res.ok) return { ok: true };
    const body = await res.json().catch(() => ({}));
    // Lỗi nghiệp vụ: message chính là mã lỗi (xem public._raise trong wallet_schema.sql).
    const code = String(body?.message ?? '').split(':')[0].trim() || `HTTP_${res.status}`;
    return { ok: false, code };
  } catch {
    return { ok: false, code: 'NETWORK' };
  }
}
