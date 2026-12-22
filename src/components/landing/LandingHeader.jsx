import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { readLandingSettings } from '../../config/landing.js';
import Logo from '../common/Logo.jsx';
import AppLink from './AppLink.jsx';
import { NAV_LINKS } from './landingContent.js';

/** Mục đang đọc (scroll-spy) để tô sáng liên kết tương ứng trên thanh điều hướng. */
function useActiveSection(ids) {
  const [active, setActive] = useState(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const seen = new Map();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        setActive(ids.find((id) => seen.get(id)) ?? null);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [ids]);
  return active;
}

const SECTION_IDS = NAV_LINKS.map(([id]) => id);

export default function LandingHeader() {
  const [open, setOpen] = useState(false);
  const active = useActiveSection(SECTION_IDS);
  const { loginUrl } = readLandingSettings();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const close = () => setOpen(false);
  const loginClass = 'btn btn-sm border border-white/35 text-white hover:bg-white/10';
  const login = loginUrl
    ? <a href={loginUrl} className={loginClass}>Đăng nhập</a>
    : <AppLink route={{ tab: 'explore' }} className={loginClass}>Đăng nhập</AppLink>;

  return (
    <header className="band sticky top-0 z-40 border-b border-white/10 bg-brand-ink text-white">
      <div className="container-app flex min-h-[64px] items-center gap-2 py-2 lg:gap-3">
        <a
          href="#landing"
          className="mr-auto flex min-h-[44px] items-center gap-2.5 rounded-xl font-extrabold"
          aria-label="BlindBag – Ẩm thực giờ vàng, về đầu trang"
          onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0 }); close(); }}
        >
          <Logo />
          <span className="text-lg">BlindBag</span>
        </a>

        <nav aria-label="Điều hướng chính" className="hidden items-center xl:flex">
          {NAV_LINKS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? 'true' : undefined}
              className={`rounded-lg px-3 py-2.5 font-semibold transition-colors hover:bg-white/10 hover:text-white ${active === id ? 'text-white underline decoration-gold decoration-2 underline-offset-8' : 'text-white/80'}`}
            >
              {label}
            </a>
          ))}
        </nav>

        <span className="hidden sm:contents">{login}</span>
        <a href="#dang-ky-cua-hang" className="btn btn-sm hidden border border-gold/70 text-amber-200 hover:bg-white/10 md:inline-flex">Đăng ký đối tác</a>
        <AppLink route={{ tab: 'explore' }} className="btn-primary btn-sm" data-testid="header-open-app">Mở ứng dụng</AppLink>

        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-xl border border-white/30 xl:hidden"
          aria-expanded={open}
          aria-controls="lp-mobile-menu"
          aria-label={open ? 'Đóng menu' : 'Mở menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      {open && (
        <nav id="lp-mobile-menu" aria-label="Menu" className="container-app grid gap-1 pb-4 xl:hidden">
          {NAV_LINKS.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={close} className="rounded-xl px-3 py-3 font-semibold text-white/90 hover:bg-white/10">{label}</a>
          ))}
          <div className="mt-2 grid grid-cols-2 gap-2">
            {loginUrl
              ? <a href={loginUrl} className={loginClass}>Đăng nhập</a>
              : <AppLink route={{ tab: 'explore' }} className={loginClass}>Đăng nhập</AppLink>}
            <a href="#dang-ky-cua-hang" onClick={close} className="btn btn-sm border border-gold/70 text-amber-200 hover:bg-white/10">Đăng ký đối tác</a>
          </div>
        </nav>
      )}
    </header>
  );
}
