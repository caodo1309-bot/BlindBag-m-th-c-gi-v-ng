import { Crosshair, LocateFixed, Loader2 } from 'lucide-react';
import { requestUserLocation } from '../../hooks/useUserLocation.js';

const NOTE = {
  default: 'vị trí mặc định',
  denied: 'bạn chưa cho phép truy cập vị trí',
  error: 'chưa lấy được vị trí',
  unsupported: 'trình duyệt không hỗ trợ định vị',
  insecure: 'cần mở trang qua HTTPS để định vị',
};

/** Cho biết khoảng cách đang được tính từ đâu, kèm nút lấy / cập nhật vị trí GPS. */
export default function LocationStatus({ location, origin = location }) {
  const { status } = location;
  const label = origin.label;
  // Đang xem tỉnh/thành khác nơi mình đứng → khoảng cách tính từ trung tâm tỉnh/thành đó.
  const note = status === 'gps' && origin !== location ? 'bạn đang ở ngoài khu vực đang xem' : NOTE[status];
  const locating = status === 'locating';
  const Icon = locating ? Loader2 : status === 'gps' ? LocateFixed : Crosshair;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted" aria-live="polite">
      <Icon size={16} className={`shrink-0 ${locating ? 'animate-spin' : status === 'gps' ? 'text-brand-text' : ''}`} aria-hidden="true" />
      <span>
        Khoảng cách đường chim bay tính từ <b className="font-semibold text-ink">{locating ? 'đang lấy vị trí…' : label}</b>
        {note && <> ({note})</>}
      </span>
      {!locating && status !== 'unsupported' && status !== 'insecure' && (
        <button type="button" className="min-h-[44px] px-1 font-semibold text-brand-text underline" onClick={() => requestUserLocation({ force: true })}>
          {status === 'gps' ? 'Cập nhật vị trí' : 'Dùng vị trí của tôi'}
        </button>
      )}
    </p>
  );
}
