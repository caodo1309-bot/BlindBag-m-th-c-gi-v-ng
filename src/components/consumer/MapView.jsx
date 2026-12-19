// Chế độ "Bản đồ" của màn hình Khám phá. File này là một chunk tải trễ (React.lazy trong ExploreTab):
// code của nó và script Google Maps chỉ được tải khi người dùng bấm sang "Bản đồ".
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, KeyRound, Loader2, MapPinned, RefreshCw, Store, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { selectStoreRating } from '../../store/selectors.js';
import { statusText } from '../../utils/bagStatus.js';
import { formatDistance, formatVnd, haversineKm } from '../../utils/timeAndFormat.js';
import { getMapId, getMapsApiKey, loadGoogleMaps, onMapsAuthFailure } from '../../utils/googleMaps.js';
import RatingInline from '../common/RatingInline.jsx';
import DirectionsLink from './DirectionsLink.jsx';

/* ------------------------------------------------------------------ */
/* Gom túi theo quán → mỗi quán một ghim                               */
/* ------------------------------------------------------------------ */

/** Nội dung badge trên ghim: giá giờ vàng thấp nhất đang bán, hoặc giờ mở bán / hết túi. */
function pinInfo(items) {
  const available = items.filter((i) => i.status === 'available');
  if (available.length) {
    const min = Math.min(...available.map((i) => i.bag.price));
    return { tone: 'available', text: formatVnd(min), long: `${available.length > 1 ? 'từ ' : ''}${formatVnd(min)}` };
  }
  const upcoming = items.filter((i) => i.status === 'upcoming').sort((a, b) => a.bag.openAt.localeCompare(b.bag.openAt))[0];
  if (upcoming) return { tone: 'upcoming', text: `Mở ${upcoming.bag.openAt}`, long: `mở bán lúc ${upcoming.bag.openAt}` };
  const closed = items.every((i) => i.status === 'closed');
  const ended = items.every((i) => i.status === 'ended');
  return { tone: 'off', text: closed ? 'Nghỉ' : ended ? 'Hết giờ' : 'Hết túi', long: closed ? 'nghỉ bán hôm nay' : ended ? 'đã qua giờ nhận hôm nay' : 'đã hết túi' };
}

function groupByStore(items) {
  const groups = new Map();
  for (const it of items) {
    const g = groups.get(it.bag.storeId) ?? { storeId: it.bag.storeId, store: it.store, distanceKm: it.distanceKm, items: [] };
    g.items.push(it);
    groups.set(it.bag.storeId, g);
  }
  return [...groups.values()].map((g) => ({ ...g, pin: pinInfo(g.items) })).sort((a, b) => a.distanceKm - b.distanceKm);
}

/* ------------------------------------------------------------------ */
/* Ghim HTML (Advanced Marker)                                         */
/* ------------------------------------------------------------------ */

// Màu đủ tương phản với chữ trắng (≥ 4.5:1).
const PIN_TONE = { available: 'bg-accent-dark', upcoming: 'bg-[#0F766E]', off: 'bg-slate-600' };

function pinClass(tone, selected) {
  return [
    'relative block whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-extrabold leading-tight text-white shadow-lg transition-transform',
    PIN_TONE[tone],
    selected ? 'scale-110 ring-4 ring-gold' : 'ring-2 ring-white',
  ].join(' ');
}

function createPinElement(group, selected) {
  const el = document.createElement('div');
  el.className = pinClass(group.pin.tone, selected);
  el.textContent = group.pin.text;
  const tip = document.createElement('span');
  tip.className = `absolute -bottom-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 ${PIN_TONE[group.pin.tone]}`;
  tip.setAttribute('aria-hidden', 'true');
  el.append(tip);
  return el;
}

function createOriginElement(isGps) {
  const el = document.createElement('div');
  el.className = `h-4 w-4 rounded-full border-2 border-white shadow ${isGps ? 'bg-[#2563EB] ring-4 ring-[#2563EB]/25' : 'bg-slate-500 ring-4 ring-slate-500/25'}`;
  return el;
}

/* ------------------------------------------------------------------ */
/* Thẻ xem nhanh của một quán                                          */
/* ------------------------------------------------------------------ */

function StoreQuickCard({ group, onClose, onOpenBag, cardRef, floating }) {
  const { state } = useBlindBagStore();
  const rating = selectStoreRating(state, group.storeId);
  const { store } = group;
  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      aria-labelledby={`quick-${group.storeId}`}
      className={`grid gap-3 rounded-2xl border border-line bg-surface p-4 outline-none ${floating ? 'max-h-[calc(100%-1.5rem)] overflow-y-auto shadow-2xl' : 'shadow-card'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 id={`quick-${group.storeId}`} className="text-lg font-bold leading-snug">{store.name}</h3>
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
            {store.district} · {formatDistance(group.distanceKm)} · <RatingInline avg={rating.avg} count={rating.count} />
          </p>
          <p className="text-sm text-muted">{store.address}</p>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label={`Đóng thông tin ${store.name}`} className="-mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-surface2">
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>

      <ul className="grid gap-2">
        {group.items.map(({ bag, status }) => (
          <li key={bag.id} className="grid gap-2 rounded-xl bg-surface2 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold leading-snug">{bag.name}</p>
                <p className="text-sm text-muted">Nhận {bag.pickupFrom} – {bag.pickupTo}</p>
              </div>
              <div className="text-right">
                <s className="block text-xs text-muted">{formatVnd(bag.originalPrice)}</s>
                <strong className="text-lg font-extrabold leading-none tabular-nums text-accent-text">{formatVnd(bag.price)}</strong>
              </div>
            </div>
            {status === 'available' ? (
              <button type="button" className="btn-primary btn-sm" onClick={() => onOpenBag(bag.id)}>
                Đặt giữ chỗ · còn {bag.qty} túi
              </button>
            ) : (
              <p className="text-sm font-semibold text-muted">{statusText(bag, status, false)}</p>
            )}
          </li>
        ))}
      </ul>

      <DirectionsLink store={store} />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Danh sách quán (dưới bản đồ, và là nội dung chính khi chưa có bản đồ) */
/* ------------------------------------------------------------------ */

function StoreList({ groups, selectedId, onSelect, onOpenBag, mapReady }) {
  return (
    <section aria-labelledby="map-store-list">
      <h3 id="map-store-list" className="mb-2 text-lg font-bold">
        {groups.length} quán {mapReady ? 'trên bản đồ' : 'gần bạn'}
      </h3>
      <ul className="grid gap-2">
        {groups.map((g) => {
          const open = g.storeId === selectedId;
          return (
            <li key={g.storeId} className="grid gap-2">
              <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-surface p-3 ${open ? 'border-brand-text' : 'border-line'}`}>
                <div className="min-w-0">
                  <p className="font-bold">{g.store.name}</p>
                  <p className="text-sm text-muted">
                    {g.store.district} · {formatDistance(g.distanceKm)} ·{' '}
                    <span className={g.pin.tone === 'available' ? 'font-bold text-accent-text' : ''}>
                      {g.pin.tone === 'available' ? `Giá giờ vàng ${g.pin.long}` : g.pin.long}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost btn-sm" aria-expanded={mapReady ? undefined : open} onClick={() => onSelect(open && !mapReady ? null : g.storeId)}>
                    <Store size={18} aria-hidden="true" />
                    {mapReady ? 'Xem trên bản đồ' : open ? 'Thu gọn' : 'Xem túi'}
                  </button>
                  <DirectionsLink store={g.store}>Chỉ đường</DirectionsLink>
                </div>
              </div>
              {!mapReady && open && <StoreQuickCard group={g} onOpenBag={onOpenBag} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Thông báo khi không hiển thị được bản đồ                            */
/* ------------------------------------------------------------------ */

function MapNotice({ phase, onRetry }) {
  if (phase === 'missing-key') {
    return (
      <div role="status" className="grid gap-2 rounded-2xl border border-gold/60 bg-accent-soft p-4">
        <h3 className="flex items-center gap-2 font-bold"><KeyRound size={18} aria-hidden="true" />Chưa cấu hình Google Maps</h3>
        <p>
          Bản đồ cần biến môi trường <code className="rounded bg-surface px-1 font-mono text-sm">VITE_GOOGLE_MAPS_API_KEY</code>. Danh sách quán,
          khoảng cách và nút chỉ đường bên dưới vẫn hoạt động bình thường.
        </p>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Sao chép <code className="font-mono">.env.example</code> thành <code className="font-mono">.env</code> ở thư mục gốc dự án.</li>
          <li>Điền key: <code className="rounded bg-surface px-1 font-mono">VITE_GOOGLE_MAPS_API_KEY=AIza…</code></li>
          <li>Chạy lại <code className="font-mono">npm run dev</code> (hoặc build lại). Trên Vercel / Netlify: thêm biến này trong phần Environment Variables rồi deploy lại.</li>
        </ol>
      </div>
    );
  }
  const auth = phase === 'auth';
  return (
    <div role="alert" className="grid gap-2 rounded-2xl border border-line bg-danger-soft p-4">
      <h3 className="flex items-center gap-2 font-bold text-danger-text"><AlertTriangle size={18} aria-hidden="true" />{auth ? 'Google Maps từ chối API key' : 'Không tải được Google Maps'}</h3>
      <p className="text-sm">
        {auth
          ? 'Kiểm tra lại key, đã bật “Maps JavaScript API” và tài khoản thanh toán chưa, và tên miền đang mở có nằm trong danh sách HTTP referrer cho phép không. Danh sách quán và chỉ đường vẫn dùng được.'
          : 'Có thể do mạng chập chờn hoặc trình chặn quảng cáo. Danh sách quán và chỉ đường bên dưới vẫn dùng được.'}
      </p>
      {!auth && (
        <button type="button" className="btn-secondary btn-sm w-fit" onClick={onRetry}>
          <RefreshCw size={18} aria-hidden="true" />Thử tải lại bản đồ
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* MapView                                                             */
/* ------------------------------------------------------------------ */

export default function MapView({ items, origin, onOpenBag }) {
  const hasKey = Boolean(getMapsApiKey());
  // loading | ready | network | auth | missing-key
  const [phase, setPhase] = useState(hasKey ? 'loading' : 'missing-key');
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState(null);
  const boxRef = useRef(null);
  const mapRef = useRef(null);
  const libRef = useRef(null);
  const markersRef = useRef(new Map());
  const cardRef = useRef(null);
  const fittedRef = useRef('');

  const groups = useMemo(() => groupByStore(items), [items]);
  // Chữ ký nội dung ghim: chỉ dựng lại marker khi tập quán hoặc badge thay đổi (không phải mỗi lần render).
  const signature = groups.map((g) => `${g.storeId}:${g.pin.tone}:${g.pin.text}`).join('|');
  const storeSet = groups.map((g) => g.storeId).join(',');
  const selected = groups.find((g) => g.storeId === selectedId) ?? null;
  const mapReady = phase === 'ready';

  // Bộ lọc làm quán đang chọn biến mất → bỏ chọn.
  useEffect(() => {
    if (selectedId && !groups.some((g) => g.storeId === selectedId)) setSelectedId(null);
  }, [groups, selectedId]);

  useEffect(() => onMapsAuthFailure(() => setPhase('auth')), []);

  // Nạp Google Maps + tạo bản đồ (chỉ chạy khi component này hiển thị, tức là người dùng đã chọn "Bản đồ").
  useEffect(() => {
    if (!hasKey) return undefined;
    let cancelled = false;
    setPhase((p) => (p === 'auth' ? p : 'loading'));
    loadGoogleMaps()
      .then(async (maps) => {
        const [{ Map }, { AdvancedMarkerElement }, { LatLngBounds }] = await Promise.all([
          maps.importLibrary('maps'),
          maps.importLibrary('marker'),
          maps.importLibrary('core'),
        ]);
        if (cancelled || !boxRef.current) return;
        libRef.current = { AdvancedMarkerElement, LatLngBounds };
        mapRef.current = new Map(boxRef.current, {
          center: { lat: origin.lat, lng: origin.lng },
          zoom: 13,
          mapId: getMapId(),
          disableDefaultUI: true,
          zoomControl: true,
          fullscreenControl: true,
          clickableIcons: false,
          gestureHandling: 'cooperative',
        });
        mapRef.current.addListener('click', () => setSelectedId(null));
        fittedRef.current = '';
        setPhase((p) => (p === 'auth' ? p : 'ready'));
      })
      .catch((err) => {
        if (!cancelled) setPhase(err?.code === 'auth' ? 'auth' : err?.code === 'missing-key' ? 'missing-key' : 'network');
      });
    return () => {
      cancelled = true;
    };
    // origin chỉ dùng làm tâm ban đầu; đổi vị trí không cần tạo lại bản đồ.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasKey, attempt]);

  // Dựng ghim quán.
  useEffect(() => {
    if (!mapReady) return undefined;
    const { AdvancedMarkerElement } = libRef.current;
    const markers = markersRef.current;
    markers.forEach((m) => { m.map = null; });
    markers.clear();
    for (const g of groups) {
      const marker = new AdvancedMarkerElement({
        map: mapRef.current,
        position: { lat: g.store.lat, lng: g.store.lng },
        content: createPinElement(g, false),
        title: `${g.store.name}: ${g.pin.long}`,
        gmpClickable: true,
      });
      marker.addListener('click', () => setSelectedId(g.storeId));
      markers.set(g.storeId, marker);
    }
    return () => {
      markers.forEach((m) => { m.map = null; });
      markers.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, signature]);

  // Làm nổi ghim đang chọn.
  useEffect(() => {
    if (!mapReady) return;
    markersRef.current.forEach((marker, id) => {
      const g = groups.find((x) => x.storeId === id);
      if (!g) return;
      marker.content.className = pinClass(g.pin.tone, id === selectedId);
      marker.zIndex = id === selectedId ? 1000 : null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, selectedId, signature]);

  // Điểm xuất phát (vị trí GPS hoặc trung tâm tỉnh/thành đang xem).
  useEffect(() => {
    if (!mapReady) return undefined;
    const { AdvancedMarkerElement } = libRef.current;
    const isGps = origin.status === 'gps';
    const marker = new AdvancedMarkerElement({
      map: mapRef.current,
      position: { lat: origin.lat, lng: origin.lng },
      content: createOriginElement(isGps),
      title: isGps ? 'Vị trí của bạn' : `${origin.label} (vị trí mặc định)`,
      zIndex: 0,
    });
    return () => {
      marker.map = null;
    };
  }, [mapReady, origin.lat, origin.lng, origin.status, origin.label]);

  // Thu phóng vừa các quán đang hiển thị (khi bản đồ sẵn sàng và mỗi lần bộ lọc đổi tập quán).
  useEffect(() => {
    if (!mapReady || fittedRef.current === storeSet) return;
    fittedRef.current = storeSet;
    const map = mapRef.current;
    if (!groups.length) {
      map.setCenter({ lat: origin.lat, lng: origin.lng });
      map.setZoom(13);
      return;
    }
    const bounds = new libRef.current.LatLngBounds();
    groups.forEach((g) => bounds.extend({ lat: g.store.lat, lng: g.store.lng }));
    // Chỉ đưa vị trí người dùng vào khung nhìn nếu ở gần (tránh thu nhỏ cả nước khi đang ở tỉnh khác).
    if (groups.some((g) => haversineKm(origin, g.store) < 30)) bounds.extend({ lat: origin.lat, lng: origin.lng });
    map.fitBounds(bounds, 56);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, storeSet]);

  const selectStore = (id) => {
    setSelectedId(id);
    if (!id || !mapReady) return;
    const g = groups.find((x) => x.storeId === id);
    mapRef.current.panTo({ lat: g.store.lat, lng: g.store.lng });
    boxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Mở thẻ xem nhanh → đưa focus vào thẻ (người dùng bàn phím / trình đọc màn hình biết thẻ đã mở).
  useEffect(() => {
    if (mapReady && selectedId) cardRef.current?.focus({ preventScroll: true });
  }, [mapReady, selectedId]);

  const showMap = hasKey && (phase === 'loading' || phase === 'ready');

  return (
    <div className="grid gap-5">
      {showMap ? (
        <div className="relative h-[min(62vh,540px)] min-h-[340px] overflow-hidden rounded-2xl border border-line bg-surface2">
          <div ref={boxRef} className="h-full w-full" role="region" aria-label="Bản đồ các quán có túi giờ vàng" />
          {phase === 'loading' && (
            <div role="status" className="absolute inset-0 grid place-items-center bg-surface2 text-muted">
              <span className="flex items-center gap-2 font-semibold"><Loader2 size={20} className="animate-spin" aria-hidden="true" />Đang tải bản đồ…</span>
            </div>
          )}
          {mapReady && !selected && groups.length > 0 && (
            <p className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-surface/95 px-3 py-1.5 text-sm font-semibold shadow">
              <MapPinned size={16} className="text-brand-text" aria-hidden="true" />Bấm vào ghim để xem túi
            </p>
          )}
          {mapReady && selected && (
            <div className="absolute inset-x-3 bottom-3 top-3 flex items-end md:left-3 md:right-auto md:w-[380px]">
              <StoreQuickCard group={selected} floating cardRef={cardRef} onClose={() => setSelectedId(null)} onOpenBag={onOpenBag} />
            </div>
          )}
        </div>
      ) : (
        <MapNotice phase={phase} onRetry={() => setAttempt((n) => n + 1)} />
      )}

      {groups.length > 0 ? (
        <StoreList groups={groups} selectedId={selectedId} onSelect={selectStore} onOpenBag={onOpenBag} mapReady={mapReady} />
      ) : (
        <p className="text-center text-muted">Không có quán nào khớp bộ lọc hiện tại.</p>
      )}
    </div>
  );
}
