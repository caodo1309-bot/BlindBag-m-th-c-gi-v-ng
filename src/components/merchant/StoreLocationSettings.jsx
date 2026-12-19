import { useState } from 'react';
import { MapPinned } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { selectStore } from '../../store/selectors.js';
import { PROVINCE_BY_CODE } from '../../data/vietnamLocations.js';
import { formatStoreAddress, isVnCoord, joinAddress, splitStoreAddress } from '../../utils/address.js';
import AddressFields from '../common/AddressFields.jsx';

const fromStore = (store) => {
  const { street, ward } = splitStoreAddress(store);
  return { provinceCode: store.provinceCode, district: store.district || '', ward, street, lat: store.lat, lng: store.lng };
};

/**
 * Cài đặt địa chỉ cửa hàng trong MyStore: Tỉnh/Thành → Khu vực → Phường/Xã → Số nhà, tên đường → Ghim tọa độ.
 * Tọa độ quyết định quán xuất hiện ở "Gần tôi" và khoảng cách hiển thị cho khách, nên bắt buộc ghim.
 */
export default function StoreLocationSettings({ storeId }) {
  const { state, actions, toast } = useBlindBagStore();
  const store = selectStore(state, storeId);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(() => fromStore(store));
  const [errors, setErrors] = useState({});

  const start = () => { setValue(fromStore(store)); setErrors({}); setOpen(true); };

  const save = (ev) => {
    ev.preventDefault();
    const e = {};
    if (value.ward.trim().length < 2) e.ward = 'Nhập phường / xã.';
    if (value.street.trim().length < 3) e.street = 'Nhập số nhà, tên đường.';
    if (!isVnCoord(value.lat, value.lng)) e.pin = 'Ghim tọa độ cửa hàng để khách gần đó tìm thấy bạn.';
    setErrors(e);
    if (Object.keys(e).length) return;
    const district = value.district.trim();
    actions.updateStoreLocation(storeId, {
      provinceCode: value.provinceCode, district, ward: value.ward.trim(), street: value.street.trim(),
      address: joinAddress({ street: value.street, ward: value.ward, district }), lat: value.lat, lng: value.lng,
    });
    toast?.(`Đã cập nhật địa chỉ — quán hiển thị tại ${PROVINCE_BY_CODE[value.provinceCode].short}.`);
    setOpen(false);
  };

  return (
    <section className="grid gap-3" aria-labelledby="store-location-title" data-testid="store-location">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="store-location-title" className="flex items-center gap-2 text-xl font-bold"><MapPinned size={22} aria-hidden="true" />Địa chỉ cửa hàng</h2>
        {!open && <button type="button" className="btn-secondary btn-sm" onClick={start}>Sửa địa chỉ</button>}
      </div>
      {!open ? (
        <p className="text-muted">{formatStoreAddress(store)}</p>
      ) : (
        <form onSubmit={save} noValidate className="grid gap-3">
          <AddressFields value={value} onChange={setValue} errors={errors} requirePin />
          <div className="flex gap-2">
            <button type="submit" className="btn-primary btn-sm">Lưu địa chỉ</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(false)}>Hủy</button>
          </div>
        </form>
      )}
    </section>
  );
}
