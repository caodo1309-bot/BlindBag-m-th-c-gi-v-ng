import DemoLink from './DemoLink.jsx';
import PhoneMockup from './PhoneMockup.jsx';

export default function HeroSection({ live }) {
  const open = live.filter((x) => x.status === 'available');
  const bagsLeft = open.reduce((s, x) => s + x.bag.qty, 0);
  return (
    <section className="band overflow-hidden bg-brand pb-12 pt-10 text-white md:pb-16 md:pt-14" aria-labelledby="lp-hero-title">
      <div className="container-app grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">
            <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" />BlindBag – Ẩm thực giờ vàng · Khắp Việt Nam
          </p>
          <h1 id="lp-hero-title" className="text-[clamp(32px,5.2vw,54px)] font-extrabold leading-[1.06] tracking-tight">Săn túi bất ngờ cuối ngày, giá giờ vàng, cùng giải cứu thực phẩm</h1>
          <p className="mt-4 max-w-[60ch] text-lg text-white/90">
            Mỗi tối, tiệm bánh, quán cà phê và nhà hàng quanh bạn còn dư món ngon. BlindBag gom chúng thành <strong>túi bất ngờ</strong> bán với giá giờ vàng: bạn đặt trước trên app, ghé quầy đúng khung giờ và nhận túi.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <DemoLink route={{ mode: 'customer', tab: 'explore' }} className="btn-primary min-h-[52px] px-6 text-lg">Dùng thử Demo App</DemoLink>
            <a className="btn min-h-[52px] border border-white/40 bg-white/10 px-5 text-white hover:bg-white/20" href="#tui-dang-ban">Xem túi đang mở bán</a>
            <DemoLink route={{ mode: 'merchant' }} className="btn min-h-[52px] border border-white/40 px-5 text-white hover:bg-white/10">Xem giao diện Cửa hàng</DemoLink>
          </div>
          <p className="mt-3 text-sm text-white/85">
            Demo chạy ngay trong trang, không cần tài khoản.{' '}
            {bagsLeft > 0 ? <>Đang có <strong>{bagsLeft} túi</strong> ở {open.length} suất mở bán (dữ liệu demo).</> : 'Hiện các suất demo đều đã hết túi.'}
          </p>
          <ul className="mt-8 grid max-w-xl grid-cols-3 gap-3 text-sm" aria-label="Điểm nổi bật">
            <li className="rounded-2xl bg-white/10 p-3"><strong className="block text-2xl font-extrabold text-amber-300">≈ 1/3</strong>giá gốc ở các túi minh họa</li>
            <li className="rounded-2xl bg-white/10 p-3"><strong className="block text-2xl font-extrabold">16–22h</strong>khung giờ nhận túi phổ biến</li>
            <li className="rounded-2xl bg-white/10 p-3"><strong className="block text-2xl font-extrabold">Tự động</strong>hoàn tiền nếu quán hết suất</li>
          </ul>
        </div>
        <PhoneMockup />
      </div>
    </section>
  );
}
