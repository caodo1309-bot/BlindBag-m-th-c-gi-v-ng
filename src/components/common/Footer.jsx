import { HardDrive, HardDriveDownload, TriangleAlert } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { STORAGE_KEY } from '../../store/persistence.js';
import Container from './Container.jsx';
import LegalLinks from './LegalLinks.jsx';

function StorageStatus() {
  const { storage } = useBlindBagStore();
  if (storage.issue === 'blocked') {
    return (
      <p className="flex items-center gap-2 font-semibold text-danger-text">
        <TriangleAlert size={16} aria-hidden="true" />Trình duyệt đang chặn bộ nhớ cục bộ — dữ liệu chỉ tồn tại tới khi tải lại trang.
      </p>
    );
  }
  const time = storage.savedAt ? new Date(storage.savedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : null;
  return (
    <p className="flex flex-wrap items-center gap-x-2">
      {storage.issue === 'corrupt' ? <HardDriveDownload size={16} aria-hidden="true" /> : <HardDrive size={16} aria-hidden="true" />}
      {storage.issue === 'corrupt' && 'Dữ liệu cũ bị lỗi đã được thay bằng dữ liệu mẫu. '}
      {time ? `Đã lưu trên trình duyệt này lúc ${time}` : 'Chưa lưu'} · khóa <code className="rounded bg-surface2 px-1">{STORAGE_KEY}</code>
    </p>
  );
}

export default function Footer() {
  const { actions } = useBlindBagStore();
  return (
    <Container as="footer" className="footer-safe border-t border-line bg-surface pt-6" innerClassName="grid gap-2 text-sm text-muted">
      <p className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-ink">BlindBag – Ẩm thực giờ vàng · bản demo</span>
        <a
          data-web-only
          href="#landing"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            actions.navigate({ view: 'landing' });
          }}
          className="min-h-[44px] content-center font-semibold text-brand-text underline"
        >
          ← Quay lại Trang giới thiệu
        </a>
      </p>
      <p className="max-w-[75ch]">
        Ghi chú: toàn bộ cửa hàng, giá cả, khung giờ nhận, giờ mô phỏng, thanh toán, hoàn tiền, cảnh báo, thông báo, đánh giá, điểm số và chỉ số tác động trong bản dựng này đều là dữ liệu mẫu / giả lập, được mô phỏng hoàn toàn phía client (trong trình duyệt) để kiểm thử giao diện. Không có giao dịch, hoàn tiền hay kết nối ví/ngân hàng thật nào.
      </p>
      <LegalLinks />
      <StorageStatus />
    </Container>
  );
}
