import { useState } from 'react';
import { Phone } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { COMMISSION_RATES } from '../../data/mockData.js';
import { selectStore } from '../../store/selectors.js';
import { normalizeStorePhone } from '../../store/persistence.js';
import MerchantWalletPanel from './MerchantWalletPanel.jsx';
import StoreLocationSettings from './StoreLocationSettings.jsx';
import WeeklySchedulePanel from './WeeklySchedulePanel.jsx';

/** Số điện thoại liên hệ của quán (hiển thị cho khách và tài xế "Nhờ Shipper lấy hộ"). */
function StoreContactSettings({ storeId }) {
  const { state, actions, toast } = useBlindBagStore();
  const store = selectStore(state, storeId);
  const [phone, setPhone] = useState(store.phone ?? '');
  const [error, setError] = useState('');
  const save = (e) => {
    e.preventDefault();
    const clean = normalizeStorePhone(phone);
    if (!clean) {
      setError('Số di động Việt Nam gồm 10 số, bắt đầu bằng 03, 05, 07, 08 hoặc 09.');
      return;
    }
    setError('');
    setPhone(clean);
    actions.updateStoreContact(storeId, { phone: clean });
    toast(`Đã lưu số liên hệ ${clean}.`);
  };
  return (
    <section aria-labelledby="contact-title" className="grid gap-3">
      <h2 id="contact-title" className="flex items-center gap-2 text-xl font-bold"><Phone size={22} aria-hidden="true" />Số điện thoại liên hệ</h2>
      <form onSubmit={save} noValidate className="grid gap-1.5">
        <div className="flex gap-2">
          <input className="field flex-1" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
            placeholder="0901 234 567" aria-label="Số điện thoại của quán" aria-invalid={!!error} />
          <button type="submit" className="btn-secondary shrink-0">Lưu</button>
        </div>
        {error && <p className="text-sm font-medium text-danger-text" role="alert">{error}</p>}
        <p className="text-sm text-muted">Khách và tài xế lấy hộ gọi số này khi cần tìm quán.</p>
      </form>
    </section>
  );
}

/** Tab 4 – Ví & Cài đặt quán: Ví cửa hàng, thông tin liên hệ, địa chỉ toàn quốc, lịch & giờ mở bán, mức phí (demo). */
export default function MerchantSettingsTab({ storeId }) {
  const { state, actions } = useBlindBagStore();
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <MerchantWalletPanel key={storeId} storeId={storeId} />
      <aside className="grid gap-8">
        <StoreContactSettings key={`c-${storeId}`} storeId={storeId} />
        <StoreLocationSettings key={`l-${storeId}`} storeId={storeId} />
        <WeeklySchedulePanel storeId={storeId} />
        <section aria-labelledby="fee-title" className="grid gap-2">
          <h2 id="fee-title" className="text-xl font-bold">Phí nền tảng theo giai đoạn</h2>
          <div role="group" aria-label="Mức hoa hồng nền tảng" className="flex flex-wrap gap-2">
            {COMMISSION_RATES.map(({ rate, label }) => (
              <button key={rate} type="button" aria-pressed={state.commissionRate === rate} onClick={() => actions.setCommission(rate)}
                className={`min-h-[44px] rounded-full border px-4 font-semibold ${state.commissionRate === rate ? 'border-brand bg-brand text-white' : 'border-line bg-surface'}`}>
                {label}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted">Bản demo cho đổi mức phí để xem ảnh hưởng tới số tiền thực nhận. Bản thật do BlindBag cấu hình theo hợp đồng của quán.</p>
        </section>
      </aside>
    </div>
  );
}
