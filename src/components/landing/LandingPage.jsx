import { useMemo } from 'react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { selectLiveBags } from '../../store/selectors.js';
import DemoLink from './DemoLink.jsx';
import LandingHeader from './LandingHeader.jsx';
import HeroSection from './HeroSection.jsx';
import CategoryStrip from './CategoryStrip.jsx';
import BrandNameSection from './BrandNameSection.jsx';
import HowItWorks from './HowItWorks.jsx';
import LiveBagsSection from './LiveBagsSection.jsx';
import ShopperBenefits from './ShopperBenefits.jsx';
import MerchantPitch from './MerchantPitch.jsx';
import FaqSection from './FaqSection.jsx';
import LandingFooter from './LandingFooter.jsx';

/**
 * Trang giới thiệu (góc nhìn "landing"). Đọc chung state với Demo App nên số túi, danh mục và
 * số liệu MyStore luôn khớp với dữ liệu demo. Mọi nút CTA chuyển sang Demo bằng actions.navigate().
 */
export default function LandingPage() {
  const { state } = useBlindBagStore();
  // Danh sách suất túi kèm trạng thái, tính từ state chung (dùng cho Hero, dải danh mục, túi đang bán).
  const live = useMemo(() => selectLiveBags(state), [state]);
  return (
    <>
      <a href="#lp-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-slate-900">Bỏ qua tới nội dung</a>
      <LandingHeader />
      <main id="lp-main" tabIndex={-1} className="outline-none">
        <HeroSection live={live} />
        <CategoryStrip live={live} />
        <BrandNameSection />
        <HowItWorks />
        <LiveBagsSection live={live} />
        <ShopperBenefits />
        <MerchantPitch />
        <FaqSection />
        <section className="band bg-accent-soft py-14" aria-labelledby="lp-cta-title">
          <div className="container-app flex flex-wrap items-center justify-between gap-6">
            <div>
              <h2 id="lp-cta-title" className="text-[clamp(24px,3vw,34px)] font-extrabold leading-tight">Thử BlindBag ngay trên trình duyệt</h2>
              <p className="mt-1 text-muted">Bản demo có đủ phân hệ Khách hàng và Cửa hàng (MyStore), không cần đăng nhập.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <DemoLink route={{ mode: 'customer', tab: 'explore' }} className="btn-primary min-h-[52px] px-6">Dùng thử Demo App</DemoLink>
              <DemoLink route={{ mode: 'merchant' }} className="btn-secondary min-h-[52px]">Xem giao diện Cửa hàng</DemoLink>
            </div>
          </div>
        </section>
      </main>
      <LandingFooter />
    </>
  );
}
