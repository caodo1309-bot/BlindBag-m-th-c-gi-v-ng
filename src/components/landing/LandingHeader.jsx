import Logo from '../common/Logo.jsx';
import DemoLink from './DemoLink.jsx';

const closeMenu = (e) => e.currentTarget.closest('details')?.removeAttribute('open');

export default function LandingHeader() {
  const links = [
    ['#cach-hoat-dong', 'Cách hoạt động'],
    ['#tui-dang-ban', 'Túi đang bán'],
    ['#danh-cho-cua-hang', 'Cửa hàng'],
    ['#cau-hoi', 'Hỏi đáp'],
  ];
  return (
    <header className="band sticky top-0 z-40 bg-brand-deep text-white">
      <div className="container-app flex min-h-[64px] items-center gap-2 py-2 sm:gap-3">
        <a href="#landing" className="mr-auto flex items-center gap-2.5 font-extrabold" aria-label="BlindBag – Ẩm thực giờ vàng, về đầu trang" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
          <Logo />
          <span className="text-lg">BlindBag</span>
          <span className="hidden text-sm font-medium text-white/80 xl:inline">– Ẩm thực giờ vàng</span>
        </a>
        <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 lg:flex">
          {links.map(([href, label]) => (
            <a key={href} className="rounded-lg px-3 py-2.5 font-semibold text-white/85 hover:bg-white/10 hover:text-white" href={href}>{label}</a>
          ))}
        </nav>
        <DemoLink route={{ mode: 'merchant' }} className="btn btn-sm hidden border border-white/40 text-white hover:bg-white/10 md:inline-flex">
          Xem giao diện Cửa hàng
        </DemoLink>
        <DemoLink route={{ mode: 'customer', tab: 'explore' }} className="btn-primary btn-sm">
          <span>Mở Demo<span className="hidden sm:inline"> tương tác</span></span>
        </DemoLink>
        <details className="relative lg:hidden">
          <summary className="grid h-11 w-11 cursor-pointer list-none place-items-center rounded-xl border border-white/30" aria-label="Mở menu">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </summary>
          <nav aria-label="Menu di động" className="absolute right-0 top-12 grid w-60 gap-1 rounded-2xl bg-surface p-2 text-ink shadow-card">
            {links.map(([href, label]) => (
              <a key={href} className="rounded-lg px-3 py-3 font-semibold hover:bg-surface2" href={href} onClick={closeMenu}>{label}</a>
            ))}
            <DemoLink route={{ mode: 'merchant' }} className="rounded-lg px-3 py-3 font-semibold text-brand-text hover:bg-surface2">
              Xem giao diện Cửa hàng
            </DemoLink>
          </nav>
        </details>
      </div>
    </header>
  );
}
