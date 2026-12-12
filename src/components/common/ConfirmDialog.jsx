import { useState } from 'react';
import { useModal } from '../../hooks/useModal.js';

const VARIANT = { primary: 'btn-primary', danger: 'btn-danger', ghost: 'btn-ghost', secondary: 'btn-secondary' };

/**
 * Hộp thoại xác nhận dùng chung.
 * details: danh sách dòng chi tiết (ví dụ các đơn bị ảnh hưởng) · summary: dòng tổng nhấn mạnh.
 * actions: [{ label, variant, onClick(checked) }] — nút đầu tiên (an toàn) nhận focus.
 */
export default function ConfirmDialog({ title, body, details, summary, checkbox, actions, onClose }) {
  const [checked, setChecked] = useState(false);
  const firstRef = useModal(onClose);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-slate-900/55" onClick={onClose} aria-hidden="true" />
      <div role="alertdialog" aria-modal="true" aria-labelledby="dlg-title" aria-describedby="dlg-body" className="relative grid w-full max-w-md gap-3 rounded-2xl bg-surface p-5 shadow-2xl">
        <h2 id="dlg-title" className="text-xl font-bold leading-tight">{title}</h2>
        <p id="dlg-body" className="text-muted">{body}</p>
        {details?.length > 0 && (
          <ul className="max-h-48 divide-y divide-line overflow-y-auto rounded-xl border border-line text-[15px]">
            {details.map((d) => <li key={d} className="px-3 py-2">{d}</li>)}
          </ul>
        )}
        {summary && <p className="rounded-xl bg-danger-soft px-3 py-2 font-bold text-danger-text">{summary}</p>}
        {checkbox && (
          <label className="flex min-h-[44px] items-center gap-3">
            <input type="checkbox" className="h-5 w-5 accent-[#0F766E]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>{checkbox}</span>
          </label>
        )}
        <div className="mt-1 flex flex-wrap justify-end gap-2">
          {actions.map((a, i) => (
            <button
              key={a.label}
              ref={i === 0 ? firstRef : undefined}
              className={VARIANT[a.variant ?? 'ghost']}
              onClick={() => {
                onClose();
                a.onClick?.(checked);
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
