// Kho state tập trung của BlindBag – Ẩm thực giờ vàng.
// Một nguồn state duy nhất cho cả Trang giới thiệu, phân hệ Khách hàng và Cửa hàng (MyStore):
//   - reducer thuần ở src/store/blindBagReducer.js (mọi luồng nghiệp vụ + chống trùng thông báo)
//   - lưu/đọc an toàn localStorage "blindbag_goldhour_v1" ở src/store/persistence.js
//   - component KHÔNG gọi dispatch trực tiếp mà dùng `actions` có tên rõ nghĩa bên dưới.
// File .js nên dùng createElement thay cho JSX.
import { createContext, createElement, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { blindBagReducer } from '../store/blindBagReducer.js';
import { STORAGE_KEY, clearPersistedState, loadPersistedState, parseExternalValue, savePersistedState } from '../store/persistence.js';
import { diffPatch, locationMatches, parseLocation, urlFor } from '../utils/viewRoute.js';
import { isNative } from '../utils/platform.js';
import ToastBanner from '../components/common/ToastBanner.jsx';
import ConfirmDialog from '../components/common/ConfirmDialog.jsx';

/** Đang chạy trong app Android/iOS (Capacitor): không có Trang giới thiệu. */
const NATIVE = isNative();
// Trung tâm thông báo chỉ tải khi mở lần đầu (chunk riêng, không nằm trong bundle trang đầu).
const NotificationCenter = lazy(() => import('../components/common/NotificationCenter.jsx'));

// Export để bản prerender (SSR lúc build) cấp state mẫu cho landing mà không cần localStorage.
export const BlindBagContext = createContext(null);

const ISSUE_TOAST = {
  corrupt: 'Dữ liệu đã lưu trên trình duyệt bị lỗi nên đã được thay bằng dữ liệu mẫu.',
  blocked: 'Trình duyệt đang chặn bộ nhớ cục bộ: thay đổi sẽ mất khi tải lại trang.',
};

/** Các hành động có tên. Mỗi hàm chỉ dispatch một action thuần tới reducer. */
function createActions(dispatch, uiRef) {
  const setUi = (patch) => dispatch({ type: 'SET_UI', patch });
  return {
    // ---- giao diện & điều hướng ----
    setUi,
    /**
     * Chuyển góc nhìn / phân hệ / tab trong cùng trang, không tải lại:
     *   navigate({ view: 'app', mode: 'merchant' }) · navigate({ view: 'landing' })
     *   navigate({ view: 'app', mode: 'customer', tab: 'explore', category: 'bakery', openBagId: 'b1' })
     * Hash URL, cuộn, focus và tiêu đề tab do useViewSync xử lý theo state.
     */
    navigate: (patch) => {
      // App native (Android/iOS) không có Trang giới thiệu: mọi yêu cầu về landing → màn hình Khám phá.
      if (NATIVE && patch.view === 'landing') patch = { view: 'app', mode: 'customer', tab: 'explore' };
      const diff = diffPatch(uiRef.current, patch);
      if (Object.keys(diff).length) setUi(diff);
      // State không đổi (đang ở Khám phá) nhưng URL vẫn là #landing / #<mục landing> → sửa URL cho khớp.
      else if (NATIVE && !locationMatches(uiRef.current)) window.history.replaceState(null, '', urlFor(uiRef.current));
    },
    toggleTimeLab: () => setUi({ timeLabOpen: !uiRef.current.timeLabOpen }),

    // ---- đồng hồ mô phỏng (bảng kiểm thử thời gian) ----
    setSimTime: (sec) => dispatch({ type: 'SET_TIME', mode: 'sim', sec: Math.max(0, sec), ms: Date.now() }),
    switchToRealTime: () => dispatch({ type: 'SET_TIME', mode: 'real' }),
    clockTick: (minute, sec, ms, date) => dispatch({ type: 'TICK', minute, sec, ms, date }),
    startNewDay: () => dispatch({ type: 'NEW_DAY' }),
    pickupAlert: (orderId, kind, remaining) => dispatch({ type: 'PICKUP_ALERT', orderId, kind, remaining }),

    // ---- Khách hàng ----
    toggleNotify: (bagId) => dispatch({ type: 'TOGGLE_NOTIFY', bagId }),
    placeOrder: ({ bagId, qty, payment, orderId, idemKey }) => dispatch({ type: 'BUY', bagId, qty, payment, orderId, idemKey }),
    confirmPickup: (orderId) => dispatch({ type: 'PICKUP', orderId }),
    saveReview: ({ orderId, scores, tags, note }) => dispatch({ type: 'SAVE_REVIEW', orderId, scores, tags, note }),

    // ---- Cửa hàng (MyStore) ----
    adjustQty: (bagId, delta) => dispatch({ type: 'ADJUST_QTY', bagId, delta }),
    reportSoldOut: (bagId) => dispatch({ type: 'SOLD_OUT', bagId }),
    cancelForShortage: (bagId, orderIds) => dispatch({ type: 'SHORTAGE', bagId, orderIds }),
    refundOrders: (orderIds, restock) => dispatch({ type: 'REFUND', orderIds, restock }),
    setPickupWindow: (bagId, { from, to }) => dispatch({ type: 'SET_WINDOW', bagId, from, to }),
    openNow: (bagId) => dispatch({ type: 'OPEN_NOW', bagId }),
    toggleScheduleDay: (storeId, day) => dispatch({ type: 'TOGGLE_DAY', storeId, day }),
    setOpenTime: (storeId, time) => dispatch({ type: 'SET_OPEN_TIME', storeId, time }),
    setCommission: (rate) => dispatch({ type: 'SET_COMMISSION', rate }),
    markOrdersSeen: (storeId) => dispatch({ type: 'MARK_SEEN', storeId }),
    /** Tạo mới (bagId = null, kể cả nhân bản) hoặc lưu chỉnh sửa túi từ BagFormModal. */
    saveBag: (storeId, bagId, form) => dispatch({ type: 'BAG_SAVE', storeId, bagId, form }),
    setBagActive: (bagId, active) => dispatch({ type: 'BAG_SET_ACTIVE', bagId, active }),
    /** Thông tin liên hệ của quán (số điện thoại hiển thị cho khách / tài xế). */
    updateStoreContact: (storeId, contact) => dispatch({ type: 'STORE_UPDATE_CONTACT', storeId, contact }),

    // ---- Ví BlindBag (component dùng qua hook useWallet: có loading, chống lặp và báo lỗi thân thiện) ----
    walletTopup: (amount, ref) => dispatch({ type: 'WALLET_TOPUP', amount, ref }),
    saveBankAccount: (storeId, bank) => dispatch({ type: 'BANK_SAVE', storeId, bank }),
    requestPayout: (storeId, amount, key) => dispatch({ type: 'PAYOUT_REQUEST', storeId, amount, key }),
    /** Cập nhật địa chỉ cửa hàng: { provinceCode, district, ward, street, address, lat, lng }. */
    updateStoreLocation: (storeId, location) => dispatch({ type: 'STORE_UPDATE_LOCATION', storeId, location }),
    /** 'shipper' = khách nhờ tài xế lấy hộ (MyStore thấy ghi chú), 'self' = tự đến nhận. */
    setPickupMethod: (orderId, method) => dispatch({ type: 'SET_PICKUP_METHOD', orderId, method }),
    cashoutCustomerBalance: ({ amount, key, bankLabel }) => dispatch({ type: 'WALLET_CASHOUT', amount, key, bankLabel }),
    reviewPayout: (payoutId, { approve, note, bankRef }) => dispatch({ type: 'PAYOUT_REVIEW', payoutId, approve, note, bankRef }),

    // ---- thông báo ----
    markNoticeRead: (id) => dispatch({ type: 'MARK_NOTICE_READ', id }),
    markAllNoticesRead: () => dispatch({ type: 'MARK_NOTICES_READ' }),
    dismissNotice: (id) => dispatch({ type: 'DISMISS_NOTICE', id }),
    clearNotices: () => dispatch({ type: 'CLEAR_NOTICES' }),
  };
}

export function BlindBagProvider({ children }) {
  // Đọc localStorage đúng một lần khi khởi tạo.
  const [boot] = useState(() => {
    const loaded = loadPersistedState();
    // Ưu tiên: URL (#app, #app-merchant, #landing…) > góc nhìn đã lưu trong localStorage > landing.
    const fromUrl = parseLocation();
    if (fromUrl) loaded.state = { ...loaded.state, ui: { ...loaded.state.ui, ...fromUrl.route } };
    // App native: mở thẳng vào ứng dụng (Khám phá), không hiển thị landing (Apple Guideline 4.2).
    if (NATIVE && loaded.state.ui.view !== 'app') loaded.state = { ...loaded.state, ui: { ...loaded.state.ui, view: 'app', mode: 'customer', tab: 'explore' } };
    return loaded;
  });
  const [state, dispatch] = useReducer(blindBagReducer, boot.state);
  const [storage, setStorage] = useState({ issue: boot.issue, savedAt: boot.savedAt });
  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [centerOpen, setCenterOpen] = useState(false);
  const skipSave = useRef(false);
  const uiRef = useRef(state.ui);
  uiRef.current = state.ui;
  const stateRef = useRef(state);
  stateRef.current = state;
  /** State mới nhất tại thời điểm gọi (dùng trong thao tác bất đồng bộ của ví, tránh đọc state cũ trong closure). */
  const getState = useCallback(() => stateRef.current, []);

  const showToast = useCallback((message, duration = 3800) => setToast({ message, duration, key: Date.now() }), []);
  const actions = useMemo(() => createActions(dispatch, uiRef), []);

  useEffect(() => {
    if (ISSUE_TOAST[boot.issue]) showToast(ISSUE_TOAST[boot.issue]);
  }, [boot.issue, showToast]);

  // Ghi xuống localStorage sau mỗi thay đổi state (trừ khi state vừa được nạp từ tab khác).
  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    const savedAt = savePersistedState(state);
    // Giữ cờ 'corrupt' để chân trang vẫn báo đã khôi phục; 'empty' hết ý nghĩa sau lần lưu đầu.
    setStorage((prev) => (savedAt ? { issue: prev.issue === 'corrupt' ? 'corrupt' : null, savedAt } : { ...prev, issue: 'blocked' }));
  }, [state]);

  // Đồng bộ khi một tab khác của cùng trình duyệt thay đổi dữ liệu (giữ nguyên góc nhìn/bộ lọc của tab này).
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || e.newValue == null) return;
      const envelope = parseExternalValue(e.newValue);
      if (!envelope) return;
      skipSave.current = true;
      dispatch({ type: 'HYDRATE', data: envelope.data });
      setStorage({ issue: null, savedAt: envelope.savedAt });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  /** Đặt lại dữ liệu mẫu: xóa localStorage rồi nạp bộ dữ liệu gốc (giữ góc nhìn đang xem). */
  const resetAll = useCallback(() => {
    const cleared = clearPersistedState();
    dispatch({ type: 'RESET' }); // effect lưu ở trên sẽ ghi bộ dữ liệu gốc đè lên localStorage
    showToast(cleared ? 'Đã đặt lại dữ liệu mẫu và ghi đè bộ nhớ trình duyệt.' : 'Đã đặt lại dữ liệu mẫu (trình duyệt đang chặn bộ nhớ nên sẽ không lưu).');
  }, [showToast]);

  // Toast cho thông báo đơn hàng: chỉ khi đang ở Demo · Khách hàng, mỗi thông báo bật toast MỘT lần
  // (cờ `announced` lưu trong localStorage). Đang ở landing hay MyStore thì giữ lại tới khi vào Khách hàng.
  const pendingAnnounce = state.ui.view === 'app' && state.ui.mode === 'customer' ? state.notices.filter((n) => !n.announced && !n.read) : [];
  const announceKey = pendingAnnounce.map((n) => n.id).join(',');
  useEffect(() => {
    if (!pendingAnnounce.length) return;
    const [latest] = pendingAnnounce;
    const more = pendingAnnounce.length - 1;
    showToast(`${latest.title}. ${latest.text}${more ? ` (+${more} cập nhật khác — mở chuông thông báo)` : ''}`, 6500);
    dispatch({ type: 'MARK_ANNOUNCED', ids: pendingAnnounce.map((n) => n.id) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi danh sách cần báo thay đổi
  }, [announceKey, showToast]);

  const openCenter = useCallback(() => setCenterOpen(true), []);
  /**
   * Xóa tài khoản trên thiết bị (bản demo không có máy chủ): xóa mọi dữ liệu BlindBag trong localStorage
   * rồi khởi tạo lại như người dùng mới. Bản thật gọi RPC delete_my_account trước (src/services/account.js).
   */
  const wipeLocalAccount = useCallback(() => {
    clearPersistedState();
    try {
      Object.keys(window.localStorage).filter((k) => k.startsWith('blindbag_')).forEach((k) => window.localStorage.removeItem(k));
      Object.keys(window.sessionStorage).filter((k) => k.startsWith('blindbag_')).forEach((k) => window.sessionStorage.removeItem(k));
    } catch { /* bộ nhớ bị chặn */ }
    dispatch({ type: 'RESET' });
  }, []);

  const value = useMemo(
    () => ({ state, actions, getState, toast: showToast, confirm: setDialog, resetAll, wipeLocalAccount, storage, openCenter }),
    [state, actions, getState, showToast, resetAll, wipeLocalAccount, storage, openCenter],
  );

  return createElement(
    BlindBagContext.Provider,
    { value },
    children,
    createElement(ToastBanner, { toast, onDone: () => setToast(null) }),
    dialog && createElement(ConfirmDialog, { ...dialog, onClose: () => setDialog(null) }),
    centerOpen && createElement(Suspense, { fallback: null }, createElement(NotificationCenter, { onClose: () => setCenterOpen(false) })),
  );
}

/**
 * Hook dùng trong mọi component:
 *   const { state, actions, toast, confirm, resetAll, storage, openCenter } = useBlindBagStore();
 */
export function useBlindBagStore() {
  const ctx = useContext(BlindBagContext);
  if (!ctx) throw new Error('useBlindBagStore phải được dùng bên trong <BlindBagProvider>.');
  return ctx;
}
