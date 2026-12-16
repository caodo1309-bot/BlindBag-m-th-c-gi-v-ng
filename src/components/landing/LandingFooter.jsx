import DemoLink from './DemoLink.jsx';

/** Chân trang landing, kèm ghi chú dữ liệu giả lập. */
export default function LandingFooter() {
  return (
    <footer className="band border-t border-line bg-surface py-8 text-sm text-muted">
      <div className="container-app grid gap-3">
        <p className="font-bold text-ink">BlindBag – Ẩm thực giờ vàng</p>
        <nav aria-label="Liên kết chân trang" className="flex flex-wrap gap-x-4">
          <a className="py-2 hover:text-ink" href="#cach-hoat-dong">Cách hoạt động</a>
          <a className="py-2 hover:text-ink" href="#tui-dang-ban">Túi đang bán</a>
          <a className="py-2 hover:text-ink" href="#danh-cho-cua-hang">Cửa hàng</a>
          <a className="py-2 hover:text-ink" href="#cau-hoi">Hỏi đáp</a>
          <DemoLink route={{ mode: 'customer', tab: 'explore' }} className="py-2 font-semibold text-brand-text hover:underline">Demo App</DemoLink>
          <a className="py-2 hover:text-ink" href="chinh-sach-bao-mat.html">Chính sách bảo mật</a>
          <a className="py-2 hover:text-ink" href="dieu-khoan-su-dung.html">Điều khoản sử dụng</a>
        </nav>
        <p className="max-w-[80ch]">
          Ghi chú: toàn bộ cửa hàng, giá, địa điểm, thanh toán, hoàn tiền, cảnh báo thời gian, thông báo, đánh giá, mức hoa hồng và chỉ số trên trang này và trong bản demo đều là dữ liệu giả lập, chạy hoàn toàn trong trình duyệt để giới thiệu và kiểm thử sản phẩm. Không có giao dịch hay hoàn tiền thật.
        </p>
      </div>
    </footer>
  );
}
