import { lazy, Suspense, useState } from 'react';
import { BellRing, ClipboardList, LayoutDashboard, Settings2, Tags } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { STORES } from '../../data/mockData.js';
import { selectStore, selectStoreRating } from '../../store/selectors.js';
import { formatStoreAddress } from '../../utils/address.js';
import { formatNumber } from '../../utils/timeAndFormat.js';
import Container from '../common/Container.jsx';
import MerchantTodayTab from './MerchantTodayTab.jsx';
import MerchantBagsTab from './MerchantBagsTab.jsx';
import MerchantOrdersTab from './MerchantOrdersTab.jsx';
import MerchantSettingsTab from './MerchantSettingsTab.jsx';

// Form túi khá nặng (ảnh, giá, giờ) → chỉ tải khi chủ quán bấm Tạo / Sửa / Nhân bản.
const BagFormModal = lazy(() => import('./BagFormModal.jsx'));

const TABS = [
  { id: 'today', label: 'Hôm nay', Icon: LayoutDashboard },
  { id: 'products', label: 'Sản phẩm & Giá', short: 'Sản phẩm', Icon: Tags },
  { id: 'orders', label: 'Đơn hàng', Icon: ClipboardList },
  { id: 'settings', label: 'Ví & Cài đặt', Icon: Settings2 },
];

/**
 * MyStore — 4 tab: Hôm nay · Sản phẩm & Giá · Đơn hàng tại quầy · Ví & Cài đặt quán.
 * Mobile: thanh tab dưới đáy (thao tác một tay khi đứng quầy); desktop: dải tab dưới header.
 */
export default function MerchantApp() {
  const { state, actions, toast } = useBlindBagStore();
  const storeId = state.ui.merchantStoreId;
  const tab = state.ui.merchantTab ?? 'today';
  const store = selectStore(state, storeId);
  const unseen = state.unseenOrders[storeId] || 0;
  const rating = selectStoreRating(state, storeId);
  const pending = state.orders.filter((o) => o.storeId === storeId && o.status === 'pending').length;
  const [form, setForm] = useState(null); // { mode: 'create'|'edit'|'duplicate', bag }

  const goTo = (id) => {
    actions.setUi({ merchantTab: id });
    window.scrollTo(0, 0);
  };
  const open = {
    create: () => setForm({ mode: 'create', bag: null }),
    edit: (bag) => setForm({ mode: 'edit', bag }),
    duplicate: (bag) => setForm({ mode: 'duplicate', bag }),
  };

  return (
    <>
      <Container className="bg-brand pb-5 pt-5 text-white">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <label className="grid w-full max-w-sm gap-1 text-[13px] font-semibold text-white/90">
            Cửa hàng đang quản lý
            <select className="field border-0" value={storeId} onChange={(e) => actions.setUi({ merchantStoreId: e.target.value })}>
              {Object.entries(STORES).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
            </select>
          </label>
          <p className="text-sm text-white/90">{formatStoreAddress(store)} · ★ {formatNumber(rating.avg)} ({rating.count} lượt)</p>
        </div>
        {unseen > 0 && (
          <div role="status" className="mt-4 flex items-center gap-3 rounded-2xl bg-gold py-2 pl-4 pr-2 text-[#3b2300]">
            <BellRing size={20} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 leading-tight">
              <strong className="block text-[16px]">Có {unseen} đơn mới vừa được đặt</strong>
              <span className="text-sm">Chuẩn bị túi trước khi khách tới nhận.</span>
            </span>
            <button type="button" className="btn-sm btn shrink-0 bg-[#3b2300] text-white" onClick={() => { actions.markOrdersSeen(storeId); goTo('orders'); }}>Xem đơn</button>
          </div>
        )}
      </Container>

      <nav aria-label="Phân hệ cửa hàng" className="band tabbar-safe no-select fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface md:static md:border-0 md:bg-brand">
        <div className="container-app flex md:gap-1">
          {TABS.map(({ id, label, short, Icon }) => {
            const active = tab === id;
            return (
              <button key={id} type="button" aria-current={active ? 'page' : undefined} onClick={() => goTo(id)} data-testid={`mtab-${id}`}
                className={`relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold md:min-h-[48px] md:flex-none md:flex-row md:gap-2 md:border-b-[3px] md:px-4 md:text-base ${active ? 'text-brand-text md:border-gold md:text-white' : 'text-muted md:border-transparent md:text-white/75 md:hover:text-white'}`}>
                <Icon size={20} aria-hidden="true" />
                <span className="md:hidden">{short ?? label}</span>
                <span className="hidden md:inline">{label}</span>
                {id === 'orders' && pending > 0 && (
                  <span className="absolute right-[calc(50%-34px)] top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-accent px-1 text-xs font-bold text-white md:static" aria-label={`${pending} đơn đang chờ nhận`}>{pending}</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <Container className="py-5 md:py-8">
        {tab === 'today' && <MerchantTodayTab storeId={storeId} onEdit={open.edit} onCreate={open.create} onGoTab={goTo} />}
        {tab === 'products' && <MerchantBagsTab storeId={storeId} onCreate={open.create} onEdit={open.edit} onDuplicate={open.duplicate} />}
        {tab === 'orders' && <MerchantOrdersTab storeId={storeId} />}
        {tab === 'settings' && <MerchantSettingsTab storeId={storeId} />}
      </Container>

      {form && (
        <Suspense fallback={<div role="status" className="fixed inset-0 z-[60] grid place-items-center bg-slate-900/40 font-semibold text-white">Đang mở biểu mẫu…</div>}>
          <BagFormModal key={`${form.mode}-${form.bag?.id ?? 'new'}`} storeId={storeId} mode={form.mode} bag={form.bag} onClose={() => setForm(null)} onSaved={(msg) => toast(msg)} />
        </Suspense>
      )}
    </>
  );
}
