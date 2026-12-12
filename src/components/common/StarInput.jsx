import { Star } from 'lucide-react';
import { SCORE_WORDS } from '../../data/mockData.js';

/**
 * Chấm 1–5 sao bằng radio ẩn: dùng được bằng bàn phím (mũi tên trái/phải) và trình đọc màn hình.
 * Mỗi sao là vùng bấm 44px.
 */
export default function StarInput({ name, label, hint, value, onChange }) {
  return (
    <fieldset className="grid gap-1">
      <legend className="font-bold">{label}</legend>
      {hint && <p className="text-sm text-muted">{hint}</p>}
      <div className="flex flex-wrap items-center gap-x-2">
        <div className="flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="group grid h-11 w-11 cursor-pointer place-items-center rounded-lg has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-gold">
              <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} className="sr-only" />
              <Star size={30} aria-hidden="true" className={n <= (value || 0) ? 'fill-gold text-gold' : 'text-line'} strokeWidth={1.8} />
              <span className="sr-only">{n} sao – {SCORE_WORDS[n]}</span>
            </label>
          ))}
        </div>
        <span className={`text-sm font-semibold ${value ? 'text-ink' : 'text-muted'}`} aria-hidden="true">{value ? `${value}/5 · ${SCORE_WORDS[value]}` : 'Chưa chấm'}</span>
      </div>
    </fieldset>
  );
}
