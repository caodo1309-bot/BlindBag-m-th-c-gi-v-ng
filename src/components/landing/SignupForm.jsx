import MerchantApplicationForm from '../common/MerchantApplicationForm.jsx';

/** Đăng ký cửa hàng đối tác trên landing — mở cho mọi tỉnh/thành trên cả nước. */
export default function SignupForm() {
  return (
    <div id="dang-ky-cua-hang" className="scroll-mt-24 self-start rounded-3xl bg-surface p-6 text-ink shadow-2xl">
      <h3 id="lp-signup-title" className="text-xl font-bold">Đăng ký cửa hàng đối tác</h3>
      <p className="mb-4 mt-1 text-sm text-muted">Tiệm bánh, quán cà phê, nhà hàng ở bất kỳ tỉnh/thành nào trên cả nước đều đăng ký được.</p>
      <MerchantApplicationForm titleId="lp-signup-title" />
    </div>
  );
}
