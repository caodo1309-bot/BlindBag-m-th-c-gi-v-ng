import Logo from '../common/Logo.jsx';
import AppLink from './AppLink.jsx';
import { NAV_LINKS } from './landingContent.js';

const BASE = import.meta.env.BASE_URL;

export default function LandingFooter({ supportEmail, partnerEmail, partnerPhone }) {
  return (
    <footer className="band border-t border-line bg-bg py-12 text-sm text-muted">
      <div className="container-app grid gap-8 md:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">
        <div>
          <p className="flex items-center gap-2.5 text-base font-extrabold text-ink"><Logo />BlindBag – Ẩm thực giờ vàng</p>
          <p className="mt-3 max-w-[40ch]">Kết nối người yêu ẩm thực với tiệm bánh, quán cà phê và siêu thị còn món ngon cuối ngày trên 34 tỉnh, thành phố Việt Nam.</p>
        </div>
        <nav aria-label="Khám phá">
          <p className="font-bold text-ink">Khám phá</p>
          <ul className="mt-2 grid">
            {NAV_LINKS.map(([id, label]) => <li key={id}><a className="inline-block py-2 hover:text-ink" href={`#${id}`}>{label}</a></li>)}
            <li><AppLink route={{ tab: 'explore' }} className="inline-block py-2 font-semibold text-brand-text hover:underline">Mở ứng dụng</AppLink></li>
          </ul>
        </nav>
        <nav aria-label="Pháp lý">
          <p className="font-bold text-ink">Pháp lý</p>
          <ul className="mt-2 grid">
            <li><a className="inline-block py-2 hover:text-ink" href={`${BASE}privacy`}>Chính sách bảo mật</a></li>
            <li><a className="inline-block py-2 hover:text-ink" href={`${BASE}terms`}>Điều khoản sử dụng</a></li>
          </ul>
        </nav>
        <div>
          <p className="font-bold text-ink">Liên hệ</p>
          <ul className="mt-2 grid">
            {supportEmail && <li className="py-2">Hỗ trợ khách hàng: <a className="font-semibold text-brand-text hover:underline" href={`mailto:${supportEmail}`}>{supportEmail}</a></li>}
            {partnerEmail && <li className="py-2">Hợp tác cửa hàng: <a className="font-semibold text-brand-text hover:underline" href={`mailto:${partnerEmail}`}>{partnerEmail}</a></li>}
            {partnerPhone && <li className="py-2">Hotline đối tác: <a className="font-semibold text-brand-text hover:underline" href={`tel:${partnerPhone.replace(/\s/g, '')}`}>{partnerPhone}</a></li>}
            <li><a className="inline-block py-2 font-semibold text-brand-text hover:underline" href="#dang-ky-cua-hang">Đăng ký đối tác</a></li>
          </ul>
        </div>
      </div>
      <p className="container-app mt-10 border-t border-line pt-6">© {new Date().getFullYear()} BlindBag – Ẩm thực giờ vàng. Thông tin dị ứng và an toàn thực phẩm của từng túi do cửa hàng cung cấp và chịu trách nhiệm.</p>
    </footer>
  );
}
