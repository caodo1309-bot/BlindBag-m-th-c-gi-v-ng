import { ArrowRight } from 'lucide-react';
import AppLink from './AppLink.jsx';
import CoveragePicker from './CoveragePicker.jsx';
import PhoneMockup from './PhoneMockup.jsx';

export default function HeroSection() {
  return (
    <section className="band relative overflow-hidden bg-brand-ink pb-14 pt-10 text-white md:pb-20 md:pt-16" aria-labelledby="lp-hero-title">
      {/* vầng sáng giờ vàng, thuần CSS */}
      <div aria-hidden="true" className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(245,158,11,.35),transparent_65%)]" />
      <div className="container-app relative grid items-center gap-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold">
            <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" />BlindBag – Ẩm thực giờ vàng · 34 tỉnh, thành phố
          </p>
          <h1 id="lp-hero-title" className="text-[clamp(34px,5.4vw,60px)] font-extrabold leading-[1.05] tracking-tight">
            Giải cứu món ngon <span className="whitespace-nowrap text-amber-300">giờ vàng</span> trên khắp Việt Nam
          </h1>
          <p className="mt-5 max-w-[56ch] text-lg text-white/90">
            Cuối ngày, tiệm bánh, quán cà phê và siêu thị quanh bạn còn dư món ngon. Đặt <strong>túi bất ngờ</strong> rẻ hơn 40–60%, ghé quầy đúng giờ để nhận, và cùng bớt lãng phí thực phẩm.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <AppLink route={{ tab: 'explore' }} className="btn-primary min-h-[56px] px-6 text-lg" data-testid="hero-open-app">
              Mở ứng dụng<ArrowRight size={20} aria-hidden="true" />
            </AppLink>
            <a href="#dang-ky-cua-hang" className="btn min-h-[56px] border border-white/40 bg-white/10 px-6 text-lg text-white hover:bg-white/20">Mở gian hàng</a>
          </div>
          <p className="mt-3 text-sm text-white/80">Miễn phí cho người mua · Không cần thẻ tín dụng · <a href="#tai-ung-dung" className="underline underline-offset-4 hover:text-white">Tải app iOS, Android</a></p>
          <CoveragePicker />
        </div>
        <PhoneMockup />
      </div>
    </section>
  );
}
