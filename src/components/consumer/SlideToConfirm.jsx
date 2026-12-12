import { useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';

/**
 * Thanh vuốt xác nhận. Phải kéo liên tục tới ≥ 95% (không tính một cú chạm)
 * để tránh bấm nhầm; thả tay giữa chừng thì thanh trượt về đầu.
 */
export default function SlideToConfirm({ label, doneLabel, onConfirm }) {
  const [value, setValue] = useState(0);
  const [done, setDone] = useState(false);
  const moves = useRef(0);

  const reset = () => {
    if (done) return;
    moves.current = 0;
    setValue(0);
  };

  const onChange = (e) => {
    const v = Number(e.target.value);
    moves.current += 1;
    setValue(v);
    if (v >= 95 && moves.current >= 3 && !done) {
      setDone(true);
      setValue(100);
      setTimeout(onConfirm, 900);
    }
  };

  if (done) {
    return (
      <div className="flex h-[60px] items-center justify-center gap-2 rounded-full bg-ok font-bold text-white" role="status">
        <CheckCircle2 size={22} aria-hidden="true" />
        {doneLabel}
      </div>
    );
  }

  return (
    <div className="relative h-[60px] rounded-full border border-line" style={{ background: `linear-gradient(90deg, var(--brand-soft) ${value}%, var(--surface-2) ${value}%)` }}>
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center pl-14 text-[15px] font-bold text-brand-text">{label}</span>
      <input
        type="range"
        min="0"
        max="100"
        value={value}
        aria-label={label}
        onChange={onChange}
        onPointerUp={reset}
        onTouchEnd={reset}
        onBlur={reset}
        className="slide-range absolute inset-0 m-0 h-full w-full"
      />
    </div>
  );
}
