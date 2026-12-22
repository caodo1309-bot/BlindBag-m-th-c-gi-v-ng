import { Suspense, lazy, useEffect, useRef, useState } from 'react';

// Form đăng ký (kèm bộ chọn địa chỉ, ghim bản đồ) nằm dưới màn hình đầu → chỉ tải khi sắp cuộn tới.
const MerchantApplicationForm = lazy(() => import('../common/MerchantApplicationForm.jsx'));

function useNearViewport(ref) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return undefined;
    if (typeof IntersectionObserver === 'undefined' || window.location.hash === '#dang-ky-cua-hang') {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, near]);
  return near;
}

const Placeholder = () => (
  <div className="grid gap-3" aria-hidden="true">
    {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-surface2" />)}
  </div>
);

/** Đăng ký cửa hàng đối tác — mở cho mọi tỉnh/thành trên cả nước. */
export default function PartnerSignup() {
  const ref = useRef(null);
  const near = useNearViewport(ref);
  return (
    <div ref={ref} id="dang-ky-cua-hang" className="min-h-[560px] scroll-mt-24 self-start rounded-3xl bg-surface p-6 text-ink shadow-2xl" data-testid="partner-signup">
      <h3 id="lp-signup-title" className="text-xl font-bold">Đăng ký đối tác</h3>
      <p className="mb-4 mt-1 text-sm text-muted">Tiệm bánh, quán cà phê, nhà hàng, siêu thị và cửa hàng tiện lợi ở 34 tỉnh, thành phố. Đội ngũ BlindBag gọi xác minh trong 1–2 ngày làm việc.</p>
      {near ? (
        <Suspense fallback={<Placeholder />}>
          <MerchantApplicationForm titleId="lp-signup-title" />
        </Suspense>
      ) : <Placeholder />}
    </div>
  );
}
