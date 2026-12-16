// Supabase Edge Function: nhận webhook PayOS → xác thực chữ ký → gọi RPC handle_bank_transfer (service_role).
// Triển khai:
//   supabase secrets set PAYOS_CHECKSUM_KEY=<Checksum Key trong PayOS Dashboard>
//   supabase functions deploy payos-webhook --no-verify-jwt
//   Khai báo URL webhook trong PayOS: https://<project-ref>.supabase.co/functions/v1/payos-webhook
// SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY được Supabase cấp sẵn cho Edge Function (không commit vào repo).
//
// Chữ ký PayOS: HMAC-SHA256(checksumKey, các trường của `data` sắp xếp theo tên, nối "key=value" bằng "&").
// Sai chữ ký → 401, không chạm vào ví. Chữ ký đúng → luôn trả 200 để PayOS không gửi lại vô hạn;
// việc chống cộng trùng do RPC đảm nhận (idempotent theo mã giao dịch `reference`).

const encoder = new TextEncoder();

function canonical(data: Record<string, unknown>): string {
  return Object.keys(data)
    .sort()
    .map((key) => {
      const value = data[key];
      const text = value === null || value === undefined || value === 'null' || value === 'undefined'
        ? ''
        : typeof value === 'object' ? JSON.stringify(value) : String(value);
      return `${key}=${text}`;
    })
    .join('&');
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const checksumKey = Deno.env.get('PAYOS_CHECKSUM_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!checksumKey || !supabaseUrl || !serviceKey) return json(500, { error: 'not_configured' });

  let body: { data?: Record<string, unknown>; signature?: string; success?: boolean; code?: string };
  try {
    body = await req.json();
  } catch {
    return json(400, { error: 'invalid_json' });
  }
  const data = body?.data;
  if (!data || typeof body.signature !== 'string') return json(400, { error: 'invalid_payload' });

  const expected = await hmacHex(checksumKey, canonical(data));
  if (!safeEqual(expected, body.signature.toLowerCase())) return json(401, { error: 'invalid_signature' });

  // Giao dịch không thành công / webhook kiểm tra khi đăng ký URL: xác nhận đã nhận, không ghi ví.
  if (body.code !== '00' || data.code !== '00' || !data.reference || !data.amount) {
    return json(200, { ok: true, ignored: true });
  }

  // Nội dung CK có thể bị ngân hàng cắt bớt: nếu không thấy mã "NAP …"/"BB…" thì dựa vào orderCode của link PayOS.
  const raw = String(data.description ?? '');
  const description = /NAP\s*[A-Z0-9]{8}|BB\s*\d{6,}/i.test(raw) || !data.orderCode ? raw : `BB${data.orderCode} ${raw}`;

  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/handle_bank_transfer`, {
    method: 'POST',
    headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      p_provider: 'payos',
      p_provider_ref: String(data.reference),
      p_amount: Math.round(Number(data.amount)),
      p_description: description,
      p_payload: data,
    }),
  });
  if (!res.ok) {
    // Lỗi phía DB: trả 500 để PayOS thử lại (RPC idempotent nên thử lại an toàn).
    return json(500, { error: 'rpc_failed', detail: await res.text() });
  }
  return json(200, { ok: true, result: await res.json() });
});
