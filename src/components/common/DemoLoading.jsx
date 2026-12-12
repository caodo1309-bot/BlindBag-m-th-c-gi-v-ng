import Logo from './Logo.jsx';

/**
 * Khung chờ nhẹ (không icon thư viện, không ảnh) hiện trong vài trăm mili-giây đầu khi chunk Demo đang tải.
 * Giữ đúng chiều cao thanh điều hướng để khi Demo hiện ra không bị xô bố cục.
 */
export function DemoHeaderPlaceholder() {
  return (
    <div className="band sticky top-0 z-40 bg-brand-deep text-white" aria-hidden="true">
      <div className="container-app flex min-h-[116px] items-start gap-2.5 py-2.5 md:min-h-[64px] md:items-center">
        <Logo />
        <span className="text-lg font-extrabold">BlindBag</span>
        <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-xs font-bold">Demo</span>
      </div>
    </div>
  );
}

export default function DemoLoading({ label = 'Đang mở Demo BlindBag…' }) {
  return (
    <div role="status" aria-live="polite" className="container-app band grid min-h-[50vh] place-items-center py-16">
      <div className="grid w-full max-w-sm justify-items-center gap-4 text-center">
        <span className="h-1.5 w-full overflow-hidden rounded-full bg-surface2">
          <span className="block h-full w-1/3 animate-[demo-load_1.1s_ease-in-out_infinite] rounded-full bg-brand motion-reduce:animate-none" />
        </span>
        <p className="font-semibold text-muted">{label}</p>
      </div>
    </div>
  );
}
