import { MapPin, Search } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { DISTRICTS } from '../../data/mockData.js';
import { bagStatus } from '../../utils/bagStatus.js';
import { CLEARED_FILTERS, hasActiveFilters, selectFilteredBags } from '../../store/selectors.js';
import { windowById } from '../../utils/timeAndFormat.js';
import Container from '../common/Container.jsx';
import BagArt from '../common/BagArt.jsx';
import FilterBar from './FilterBar.jsx';
import BagCard from './BagCard.jsx';

export default function ExploreTab({ onOpenBag }) {
  const { state, actions } = useBlindBagStore();
  const setUi = (patch) => actions.setUi(patch);
  const results = selectFilteredBags(state);
  const filtered = hasActiveFilters(state);
  const counts = state.bags.reduce((acc, b) => ({ ...acc, [bagStatus(b, state)]: (acc[bagStatus(b, state)] || 0) + 1 }), {});
  const clear = () => setUi(CLEARED_FILTERS);
  const activeWindow = windowById(state.ui.window ?? 'all');
  const windowOn = activeWindow.id !== 'all';
  const clearWindow = () => setUi({ window: 'all' });

  return (
    <>
      <Container className="bg-brand pb-7 pt-6 text-white md:pt-8">
        <h1 className="text-[clamp(28px,4.4vw,44px)] font-extrabold leading-[1.08] tracking-tight">Túi giờ vàng quanh bạn tối nay</h1>
        <p className="mt-2 text-white/90">
          {counts.available || 0} túi đang mở bán · {counts.upcoming || 0} túi sắp mở · nhận trực tiếp tại quầy ở TP.HCM
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]">
          <label className="grid gap-1 text-[13px] font-semibold text-white/90">
            Khu vực
            <span className="relative">
              <MapPin size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <select id="district" className="field border-0 pl-10" value={state.ui.district} onChange={(e) => setUi({ district: e.target.value })}>
                <option value="all">Tất cả khu vực</option>
                {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </span>
          </label>
          <label className="grid gap-1 text-[13px] font-semibold text-white/90">
            Tìm theo tên quán hoặc món
            <span className="relative">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input id="search" type="search" autoComplete="off" className="field border-0 pl-10" placeholder="Ví dụ: croissant, sushi, rau củ" value={state.ui.query} onChange={(e) => setUi({ query: e.target.value })} />
            </span>
          </label>
        </div>
      </Container>

      <FilterBar />

      <Container className="py-6 md:py-8">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-xl font-bold">{results.length} túi giờ vàng{filtered ? ' phù hợp' : ''}</h2>
          {filtered && <button type="button" className="min-h-[44px] px-1 font-semibold text-brand-text underline" onClick={clear}>Đặt lại bộ lọc</button>}
        </div>
        {windowOn && results.length > 0 && (
          <p className="-mt-2 mb-4 text-sm text-muted">
            Đang hiện các suất có khung nhận giao với {activeWindow.from} – {activeWindow.to}.{' '}
            <button type="button" className="font-semibold text-brand-text underline" onClick={clearWindow}>Xóa bộ lọc khung giờ</button>
          </p>
        )}

        {results.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,270px),1fr))] gap-4 md:gap-5">
            {results.map((r) => <BagCard key={r.bag.id} {...r} onOpen={() => onOpenBag(r.bag.id)} />)}
          </div>
        ) : (
          <div className="mx-auto my-6 grid max-w-md justify-items-center gap-3 text-center">
            <BagArt category="bakery" className="w-48" />
            <h3 className="text-lg font-bold">{windowOn ? `Không có túi nhận trong khung “${activeWindow.short}”` : 'Chưa có túi nào khớp bộ lọc'}</h3>
            <p className="text-muted">
              {windowOn
                ? `Không suất nào có giờ nhận giao với ${activeWindow.from} – ${activeWindow.to} cùng các điều kiện còn lại. Thử khung giờ khác hoặc đặt lại toàn bộ bộ lọc.`
                : 'Thử khu vực khác hoặc bỏ bớt điều kiện. Túi giờ vàng mới mở bán liên tục từ chiều tới tối.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {windowOn && <button type="button" className="btn-primary" onClick={clearWindow}>Xóa bộ lọc khung giờ</button>}
              <button type="button" className={windowOn ? 'btn-secondary' : 'btn-primary'} onClick={clear}>Đặt lại bộ lọc</button>
            </div>
          </div>
        )}
      </Container>
    </>
  );
}
