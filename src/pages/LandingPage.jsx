import { useEffect, useMemo } from 'react';
import { readLandingSettings } from '../config/landing.js';
import { preloadDemoWhenIdle } from '../lazyDemo.js';
import AppLink from '../components/landing/AppLink.jsx';
import LandingHeader from '../components/landing/LandingHeader.jsx';
import HeroSection from '../components/landing/HeroSection.jsx';
import ImpactMetrics from '../components/landing/ImpactMetrics.jsx';
import HowItWorks from '../components/landing/HowItWorks.jsx';
import CategoriesSection from '../components/landing/CategoriesSection.jsx';
import PartnerSection from '../components/landing/PartnerSection.jsx';
import TrustSection from '../components/landing/TrustSection.jsx';
import DownloadSection from '../components/landing/DownloadSection.jsx';
import FaqSection from '../components/landing/FaqSection.jsx';
import LandingFooter from '../components/landing/LandingFooter.jsx';

/**
 * Trang chủ BlindBag – Ẩm thực giờ vàng (chỉ trên web; app Android/iOS mở thẳng vào ứng dụng).
 * Prop `settings` để ghi đè cấu hình (test, prerender); mặc định đọc BLINDBAG_CONFIG.landing trong index.html.
 */
export default function LandingPage({ settings }) {
  const s = useMemo(() => settings ?? readLandingSettings(), [settings]);

  // Đang xem trang chủ: tải trước ứng dụng lúc trình duyệt rảnh để bấm "Mở ứng dụng" là hiện ngay.
  useEffect(() => preloadDemoWhenIdle(), []);

  return (
    <>
      <a href="#lp-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-slate-900">Bỏ qua tới nội dung</a>
      <LandingHeader />
      <main id="lp-main" tabIndex={-1} className="outline-none">
        <HeroSection />
        <ImpactMetrics metrics={s.metrics} />
        <HowItWorks />
        <CategoriesSection />
        <PartnerSection partnerEmail={s.partnerEmail} partnerPhone={s.partnerPhone} />
        <TrustSection />
        <DownloadSection appStoreUrl={s.appStoreUrl} playStoreUrl={s.playStoreUrl} />
        <FaqSection supportEmail={s.supportEmail} />
        <section className="band bg-accent-soft py-14" aria-labelledby="lp-cta-title">
          <div className="container-app flex flex-wrap items-center justify-between gap-6">
            <div>
              <h2 id="lp-cta-title" className="text-[clamp(24px,3vw,34px)] font-extrabold leading-tight">Tối nay ăn gì? Mở túi giờ vàng.</h2>
              <p className="mt-1 text-muted">Miễn phí cho người mua. Cửa hàng đăng ký trong 2 phút.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <AppLink route={{ tab: 'explore' }} className="btn-primary min-h-[52px] px-6">Mở ứng dụng</AppLink>
              <a href="#dang-ky-cua-hang" className="btn-secondary min-h-[52px]">Đăng ký đối tác</a>
            </div>
          </div>
        </section>
      </main>
      <LandingFooter supportEmail={s.supportEmail} partnerEmail={s.partnerEmail} partnerPhone={s.partnerPhone} />
    </>
  );
}
