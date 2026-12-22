import { Suspense } from 'react';
import DemoLoading, { DemoHeaderPlaceholder } from './components/common/DemoLoading.jsx';
import LandingPage from './pages/LandingPage.jsx';
import { useBlindBagStore } from './hooks/useBlindBagStore.js';
import { useViewSync } from './hooks/useViewSync.js';
import { LazyConsumerApp, LazyFooter, LazyMerchantApp, LazyNavbar, LazyTimeLab } from './lazyDemo.js';

/**
 * Một SPA, hai góc nhìn dùng chung MỘT nguồn state (BlindBagProvider / useBlindBagStore):
 *   viewMode = 'landing' → Trang chủ (src/pages/LandingPage.jsx)  (hash #landing hoặc #<mục>; không có trên app native)
 *   viewMode = 'app'     → Ứng dụng, phân hệ:
 *                          mode 'customer' → Khách hàng           (#app, #app-orders, #app-impact)
 *                          mode 'merchant' → Cửa hàng (MyStore)   (#app-merchant)
 * Đổi góc nhìn chỉ là actions.navigate(), không tải lại trang, nên dữ liệu túi, đơn, đánh giá,
 * thông báo… giữ nguyên. useViewSync đồng bộ hash URL, nút Back/Forward, cuộn, focus và tiêu đề tab.
 *
 * Hiệu năng: Landing nằm trong bundle đầu; toàn bộ Demo (Navbar, Khách hàng, MyStore, Footer, bảng thời gian)
 * là chunk tải trễ qua React.lazy + Suspense, được tải trước khi trình duyệt rảnh hoặc khi người dùng sắp bấm.
 */
export default function App() {
  const { state } = useBlindBagStore();
  useViewSync();
  const { view: viewMode, mode, timeLabOpen } = state.ui;

  if (viewMode !== 'app') {
    return (
      <div key="landing" className="view-enter">
        <LandingPage />
      </div>
    );
  }
  return (
    <div key="app" className="view-enter flex min-h-screen flex-col">
      <Suspense fallback={<DemoHeaderPlaceholder />}>
        <LazyNavbar />
      </Suspense>
      {timeLabOpen && (
        <Suspense fallback={null}>
          <LazyTimeLab />
        </Suspense>
      )}
      {/* <main> nằm ngoài Suspense để useViewSync luôn focus được vào #app-main khi đổi góc nhìn */}
      <main id="app-main" tabIndex={-1} className="flex-1 outline-none" aria-label={mode === 'merchant' ? 'Demo · Cửa hàng (MyStore)' : 'Demo · Khách hàng'}>
        <Suspense fallback={<DemoLoading label={mode === 'merchant' ? 'Đang mở Cửa hàng (MyStore)…' : 'Đang mở Demo Khách hàng…'} />}>
          {mode === 'merchant' ? <LazyMerchantApp key="merchant" /> : <LazyConsumerApp key="customer" />}
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <LazyFooter />
      </Suspense>
    </div>
  );
}
