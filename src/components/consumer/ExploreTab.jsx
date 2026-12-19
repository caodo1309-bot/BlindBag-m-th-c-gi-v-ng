import { lazy, Suspense, useState } from 'react';
import { ChevronDown, List, Map as MapIcon, MapPin, Search } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useUserLocation } from '../../hooks/useUserLocation.js';
import { resolveArea, useAreaPreference } from '../../store/areaPreference.js';
import { CLEARED_FILTERS, hasActiveFilters, selectFilteredBags } from '../../store/selectors.js';
import { windowById } from '../../utils/timeAndFormat.js';
import Container from '../common/Container.jsx';
import BagArt from '../common/BagArt.jsx';
import FilterBar from './FilterBar.jsx';
import BagCard from './BagCard.jsx';
import LocationStatus from './LocationStatus.jsx';
import AreaComingSoon from './AreaComingSoon.jsx';

// Chunk bản đồ (và script Google Maps bên trong) chỉ tải khi người dùng bấm "Bản đồ".
const MapView = lazy(() => import('./MapView.jsx'));
const LocationPickerModal = lazy(() => import('../common/LocationPickerModal.jsx'));

const VIEWS = [
  { id: 'list', label: 'Danh sách', Icon: List },
  { id: 'map', label: 'Bản đồ', Icon: MapIcon },
];
// Nhớ chế độ xem trong phiên (đổi tab rồi quay lại vẫn giữ). Không lưu localStorage:
// tải lại trang luôn về "Danh sách" để không tự nạp Google Maps khi người dùng chưa bấm.
let lastView = 'list';

export default function ExploreTab({ onOpenBag }) {
  const { state, actions } = useBlindBagStore();
  const setUi = (patch) => actions.setUi(patch);
  const location = useUserLocation({ request: true });
  const [view, setViewState] = useState(lastView);
  const setView = (v) => {
    lastView = v;
    setViewState(v);
  };
  // Khu vực đang xem (GPS + bán kính, hoặc tỉnh/thành + khu vực) — lựa chọn lưu localStorage, xem areaPreference.js.
  const area = resolveArea(useAreaPreference(), location);
  const [pickerOpen, setPickerOpen] = useState(false);
  const results = selectFilteredBags(state, area.origin, area);
  // Mọi túi trong khu vực, bỏ qua bộ lọc khác: 0 → khu vực chưa có quán ("BlindBag sắp có mặt tại …").
  const inArea = selectFilteredBags({ ...state, ui: { ...state.ui, ...CLEARED_FILTERS } }, area.origin, area);
  const counts = inArea.reduce((acc, r) => ({ ...acc, [r.status]: (acc[r.status] || 0) + 1 }), {});
  const filtered = hasActiveFilters(state);
  const clear = () => setUi(CLEARED_FILTERS);
  const activeWindow = windowById(state.ui.window ?? 'all');
  const windowOn = activeWindow.id !== 'all';
  const clearWindow = () => setUi({ window: 'all' });

  return (
    <>
      <Container className="bg-brand pb-7 pt-6 text-white md:pt-8">
        <button type="button" onClick={() => setPickerOpen(true)} data-testid="area-button"
          className="no-select mb-3 inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-full bg-white/15 py-1.5 pl-3 pr-2.5 font-semibold hover:bg-white/25"
          aria-label={`Khu vực: ${area.label}. Bấm để đổi tỉnh/thành hoặc bán kính`}>
          <MapPin size={18} className="shrink-0 text-gold" aria-hidden="true" />
          <span className="truncate">{area.label}</span>
          <ChevronDown size={18} className="shrink-0" aria-hidden="true" />
        </button>
        <h1 className="text-[clamp(28px,4.4vw,44px)] font-extrabold leading-[1.08] tracking-tight">Túi giờ vàng quanh bạn tối nay</h1>
        <p className="mt-2 text-white/90">
          {counts.available || 0} túi đang mở bán · {counts.upcoming || 0} túi sắp mở · nhận trực tiếp tại quầy ở {area.placeName}
        </p>
        {area.needsGps && <p className="mt-1 text-sm text-white/85">Chưa có vị trí GPS — đang hiện quán ở {area.label}.</p>}
        <label className="mt-5 grid gap-1 text-[13px] font-semibold text-white/90">
          Tìm theo tên quán hoặc món
          <span className="relative">
            <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input id="search" type="search" autoComplete="off" className="field border-0 pl-10" placeholder="Ví dụ: croissant, cơm gà, bánh mì, rau củ" value={state.ui.query} onChange={(e) => setUi({ query: e.target.value })} />
          </span>
        </label>
      </Container>

      <FilterBar />

      <Container className="py-6 md:py-8">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h2 className="text-xl font-bold">{results.length} túi giờ vàng{filtered ? ' phù hợp' : ''}</h2>
            {filtered && <button type="button" className="min-h-[44px] px-1 font-semibold text-brand-text underline" onClick={clear}>Đặt lại bộ lọc</button>}
          </div>
          <div role="group" aria-label="Chế độ hiển thị" className="inline-flex rounded-xl border border-line bg-surface p-1">
            {VIEWS.map(({ id, label, Icon }) => {
              const on = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setView(id)}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 font-semibold ${on ? 'bg-brand-text text-white' : 'text-muted hover:text-ink'}`}
                >
                  <Icon size={18} aria-hidden="true" />{label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="mb-4"><LocationStatus location={location} origin={area.origin} /></div>
        {windowOn && results.length > 0 && (
          <p className="-mt-2 mb-4 text-sm text-muted">
            Đang hiện các suất có khung nhận giao với {activeWindow.from} – {activeWindow.to}.{' '}
            <button type="button" className="font-semibold text-brand-text underline" onClick={clearWindow}>Xóa bộ lọc khung giờ</button>
          </p>
        )}

        {inArea.length === 0 ? (
          <AreaComingSoon area={area} location={location} onPickArea={() => setPickerOpen(true)} />
        ) : view === 'map' ? (
          <Suspense fallback={<p role="status" className="py-10 text-center font-semibold text-muted">Đang mở bản đồ…</p>}>
            <MapView items={results} origin={area.origin} onOpenBag={onOpenBag} />
          </Suspense>
        ) : results.length > 0 ? (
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
                : 'Thử bỏ bớt điều kiện hoặc đổi khu vực. Túi giờ vàng mới mở bán liên tục từ chiều tới tối.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {windowOn && <button type="button" className="btn-primary" onClick={clearWindow}>Xóa bộ lọc khung giờ</button>}
              <button type="button" className={windowOn ? 'btn-secondary' : 'btn-primary'} onClick={clear}>Đặt lại bộ lọc</button>
            </div>
          </div>
        )}
      </Container>
      {pickerOpen && (
        <Suspense fallback={null}>
          <LocationPickerModal onClose={() => setPickerOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
