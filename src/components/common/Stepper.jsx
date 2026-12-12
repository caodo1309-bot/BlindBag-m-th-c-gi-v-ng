import { Minus, Plus } from 'lucide-react';

/** Bộ tăng/giảm số lượng với nút 48px. */
export default function Stepper({ value, onChange, min = 0, max = Infinity, label, size = 'md' }) {
  const big = size === 'lg';
  return (
    <div role="group" aria-label={label} className="inline-flex items-center overflow-hidden rounded-2xl border border-line bg-surface">
      <button type="button" className="grid h-12 w-12 place-items-center bg-surface2 disabled:opacity-40" aria-label="Bớt 1 túi" disabled={value <= min} onClick={() => onChange(value - 1)}>
        <Minus size={20} />
      </button>
      <output aria-live="polite" className={`text-center font-extrabold tabular-nums ${big ? 'min-w-[64px] text-2xl' : 'min-w-[48px] text-xl'}`}>{value}</output>
      <button type="button" className="grid h-12 w-12 place-items-center bg-surface2 disabled:opacity-40" aria-label="Thêm 1 túi" disabled={value >= max} onClick={() => onChange(value + 1)}>
        <Plus size={20} />
      </button>
    </div>
  );
}
