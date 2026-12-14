import { useState } from 'react';
import { readLandingConfig } from './landingContent.js';

/** Biểu mẫu đăng ký cửa hàng: minh họa (không gửi đi) hoặc mở signupUrl thật nếu đã cấu hình. */
export default function SignupForm() {
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setMsg('Vui lòng nhập tên cửa hàng.');
    const { signupUrl } = readLandingConfig();
    if (signupUrl) {
      window.open(signupUrl, '_blank', 'noopener');
      return setMsg('Đã mở biểu mẫu đăng ký chính thức trong tab mới.');
    }
    setMsg(`Cảm ơn ${name.trim()}! Đây là biểu mẫu minh họa nên thông tin chưa được gửi đi. Trong lúc chờ, bạn có thể thử giao diện Cửa hàng (MyStore) trong bản demo.`);
  };
  return (
    <form id="dang-ky-cua-hang" onSubmit={submit} className="scroll-mt-24 self-start rounded-3xl bg-surface p-6 text-ink shadow-2xl" aria-labelledby="lp-signup-title" noValidate>
      <h3 id="lp-signup-title" className="text-xl font-bold">Đăng ký cửa hàng đối tác</h3>
      <p className="mt-1 text-sm text-muted">Để lại thông tin, đội ngũ BlindBag sẽ liên hệ khi mở khu vực của bạn.</p>
      <label className="mt-4 grid gap-1 text-sm font-semibold">Tên cửa hàng
        <input className="field" name="ten" autoComplete="organization" placeholder="Ví dụ: Tiệm bánh Mây" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="mt-3 grid gap-1 text-sm font-semibold">Loại hình
        <select className="field" name="loai" defaultValue="Tiệm bánh">
          <option>Tiệm bánh</option><option>Quán cà phê</option><option>Nhà hàng / quán ăn</option><option>Cửa hàng trái cây, rau củ</option>
        </select>
      </label>
      <label className="mt-3 grid gap-1 text-sm font-semibold">Khu vực tại TP.HCM
        <select className="field" name="khu" defaultValue="Quận 1">
          <option>Quận 1</option><option>Quận 3</option><option>Bình Thạnh</option><option>Phú Nhuận</option><option>Thủ Đức</option><option>Gò Vấp</option><option>Khu vực khác</option>
        </select>
      </label>
      <button type="submit" className="btn-primary mt-5 w-full">Đăng ký cửa hàng</button>
      {msg && <p className="mt-3 rounded-xl bg-brand-soft p-3 text-sm" role="status">{msg}</p>}
    </form>
  );
}
