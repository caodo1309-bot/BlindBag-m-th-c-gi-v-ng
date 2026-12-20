/**
 * Khớp mã đơn khi nhân viên gõ: "BB-1042", "bb1042", "1042" hay chỉ 4 ký tự cuối "042" đều tìm được.
 * Chữ số khớp phần cuối mã; chữ và số khớp liên tục bất kể dấu gạch.
 */
export function matchOrderCode(orderId, query) {
  const q = query.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!q) return true;
  const id = orderId.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^\d+$/.test(q) ? id.replace(/\D/g, '').endsWith(q) : id.includes(q);
}

