import { formatMoney, reformatMoneyInput } from '../../utils/bagForm.js';

/**
 * Ô nhập tiền VNĐ: tự thêm dấu chấm hàng nghìn khi gõ ("45000" → "45.000"), bàn phím số trên điện thoại,
 * con trỏ giữ đúng chỗ khi sửa giữa chừng. Giá trị trả ra là số nguyên (hoặc null khi để trống).
 */
export default function MoneyInput({ id, value, onChange, invalid, describedBy, placeholder, label, field }) {
  const handle = (e) => {
    const el = e.target;
    const { text, value: next, caret } = reformatMoneyInput(el.value, el.selectionStart ?? el.value.length);
    el.value = text;
    try { el.setSelectionRange(caret, caret); } catch { /* một số bàn phím không cho đặt con trỏ */ }
    onChange(next);
  };
  return (
    <div className="relative">
      <input
        id={id}
        data-field={field}
        className="field pr-10 text-right text-lg font-bold tabular-nums"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="next"
        value={formatMoney(value)}
        onChange={handle}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={!!invalid}
        aria-describedby={describedBy}
      />
      <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-bold text-muted" aria-hidden="true">đ</span>
    </div>
  );
}
