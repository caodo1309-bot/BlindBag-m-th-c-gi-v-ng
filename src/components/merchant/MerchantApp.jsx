import { BellRing } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { STORES } from '../../data/mockData.js';
import { formatNumber } from '../../utils/timeAndFormat.js';
import { selectStore, selectStoreRating, selectStoreSummary } from '../../store/selectors.js';
import Container from '../common/Container.jsx';
import { formatStoreAddress } from '../../utils/address.js';
import ReviewsPanel from './ReviewsPanel.jsx';
import RevenueCommissionCard from './RevenueCommissionCard.jsx';
import DailyInventoryPanel from './DailyInventoryPanel.jsx';
import PendingOrders from './PendingOrders.jsx';
import WeeklySchedulePanel from './WeeklySchedulePanel.jsx';
import MerchantWalletPanel from './MerchantWalletPanel.jsx';
import StoreLocationSettings from './StoreLocationSettings.jsx';

export default function MerchantApp() {
  const { state, actions } = useBlindBagStore();
  const storeId = state.ui.merchantStoreId;
  const store = selectStore(state, storeId);
  const summary = selectStoreSummary(state, storeId);
  const unseen = state.unseenOrders[storeId] || 0;
  const rating = selectStoreRating(state, storeId);

  return (
    <>
      <Container className="bg-brand pb-7 pt-6 text-white">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <label className="grid w-full max-w-sm gap-1 text-[13px] font-semibold text-white/90">
            Cửa hàng đang quản lý
            <select className="field border-0" value={storeId} onChange={(e) => actions.setUi({ merchantStoreId: e.target.value })}>
              {Object.entries(STORES).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
            </select>
          </label>
          <p className="text-white/90">{formatStoreAddress(store)} · ★ {formatNumber(rating.avg)} ({rating.count} lượt)</p>
        </div>

        {unseen > 0 && (
          <div role="status" className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-gold py-2.5 pl-4 pr-2.5 text-[#3b2300]">
            <BellRing size={20} aria-hidden="true" />
            <strong className="text-[17px]">Có {unseen} đơn mới vừa được đặt</strong>
            <span className="flex-1">Chuẩn bị túi trước khi khách tới nhận.</span>
            <button type="button" className="btn-sm btn bg-[#3b2300] text-white" onClick={() => actions.markOrdersSeen(storeId)}>Đã xem</button>
          </div>
        )}

        <RevenueCommissionCard summary={summary} />
      </Container>

      <Container className="py-6 md:py-8" innerClassName="grid items-start gap-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <DailyInventoryPanel bags={summary.bags} />
        <aside className="grid gap-7">
          <PendingOrders storeId={storeId} />
          <ReviewsPanel storeId={storeId} />
          <WeeklySchedulePanel storeId={storeId} />
          <StoreLocationSettings key={storeId} storeId={storeId} />
        </aside>
      </Container>

      <Container className="pb-8 md:pb-10" innerClassName="border-t border-line pt-6 md:pt-8">
        <MerchantWalletPanel key={storeId} storeId={storeId} />
      </Container>
    </>
  );
}
