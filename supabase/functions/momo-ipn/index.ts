// Supabase Edge Function: nhận IPN của MoMo (API v2) → xác thực chữ ký → gọi RPC handle_momo_ipn (service_role).
// Triển khai:
//   supabase secrets set MOMO_PARTNER_CODE=... MOMO_ACCESS_KEY=... MOMO_SECRET_KEY=...
//   supabase functions deploy momo-ipn --no-verify-jwt
//   Khi tạo giao dịch MoMo (phía server, không bao giờ ở frontend): orderId = "BB<order_no>", amount = gross_amount,
//   ipnUrl = https://<project-ref>.supabase.co/functions/v1/momo-ipn
//
// Chữ ký IPN: HMAC-SHA256(secretKey, "accessKey=…&amount=…&extraData=…&message=…&orderId=…&orderInfo=…&orderType=…
//   &partnerCode=…&payType=…&requestId=…&responseTime=…&resultCode=…&transId=…").
// Sai chữ ký → 401, không chạm vào ví. Đúng → trả 204 như MoMo yêu cầu; RPC idempotent theo transId.

const encoder = new TextEncoder();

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

const FIELDS = ['amount', 'extraData', 'message', 'orderId', 'orderInfo', 'orderType', 'partnerCode', 'payType', 'requestId', 'responseTime', 'resultCode', 'transId'];

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const partnerCode = Deno.env.get('MOMO_PARTNER_CODE');
  const accessKey = Deno.env.get('MOMO_ACCESS_KEY');
  const secretKey = Deno.env.get('MOMO_SECRET_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!partnerCode || !accessKey || !secretKey || !supabaseUrl || !serviceKey) return json(500, { error: 'not_configured' });

  let ipn: Record<string, unknown>;
  try {
    ipn = await req.json();
  } catch {
    return json(400, { error: 'invalid_json' });
  }
  if (typeof ipn?.signature !== 'string') return json(400, { error: 'invalid_payload' });

  const raw = `accessKey=${accessKey}&` + FIELDS.map((f) => `${f}=${ipn[f] ?? ''}`).join('&');
  const expected = await hmacHex(secretKey, raw);
  if (!safeEqual(expected, ipn.signature.toLowerCase()) || ipn.partnerCode !== partnerCode) {
    return json(401, { error: 'invalid_signature' });
  }

  const orderNo = /^BB(\d{6,12})$/.exec(String(ipn.orderId ?? ''))?.[1];
  if (!orderNo || !ipn.transId) return new Response(null, { status: 204 }); // không phải đơn BlindBag: bỏ qua

  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/handle_momo_ipn`, {
    method: 'POST',
    headers: { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      p_order_no: Number(orderNo),
      p_amount: Math.round(Number(ipn.amount)),
      p_trans_id: String(ipn.transId),
      p_result_code: Number(ipn.resultCode),
      p_payload: ipn,
    }),
  });
  // Lỗi DB → 500 để MoMo gửi lại (RPC idempotent nên gửi lại an toàn).
  if (!res.ok) return json(500, { error: 'rpc_failed', detail: await res.text() });
  return new Response(null, { status: 204 });
});
