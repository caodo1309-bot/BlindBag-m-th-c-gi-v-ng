import { useEffect, useLayoutEffect, useRef } from 'react';
import { locationMatches, parseLocation, scrollToSection, scrollToTop, urlFor } from '../utils/viewRoute.js';
import { useBlindBagStore } from './useBlindBagStore.js';

const LANDING_TITLE = typeof document !== 'undefined' ? document.title : 'BlindBag – Ẩm thực giờ vàng';

/**
 * Đồng bộ hai chiều giữa state.ui (view/mode/tab) và URL hash + xử lý cuộn, focus, tiêu đề tab.
 * - state → URL: đổi góc nhìn hoặc phân hệ thì pushState (nút Back quay lại được), đổi tab thì replaceState.
 * - URL → state: Back/Forward, sửa hash bằng tay, bấm link "#app-merchant"… → navigate().
 * Không có vòng lặp: mỗi chiều chỉ ghi khi giá trị thật sự khác (locationMatches / diffPatch).
 */
export function useViewSync() {
  const { state, actions } = useBlindBagStore();
  const { navigate } = actions;
  const { view, mode, tab, merchantTab } = state.ui;

  const prev = useRef(null);
  const viewRef = useRef(view);
  viewRef.current = view; // cập nhật trong lúc render: sự kiện scroll đến sau đó biết ta đã rời landing
  const landingY = useRef(0);
  const pendingSection = useRef(parseLocation()?.section ?? null);

  // ---- state → URL ----
  useEffect(() => {
    const ui = { view, mode, tab, merchantTab };
    const before = prev.current;
    if (!locationMatches(ui)) {
      const bigMove = before && (before.view !== view || before.mode !== mode);
      window.history[bigMove ? 'pushState' : 'replaceState'](null, '', urlFor(ui));
    }
    prev.current = ui;
  }, [view, mode, tab, merchantTab]);

  // ---- URL → state ----
  useEffect(() => {
    const onNav = () => {
      const parsed = parseLocation();
      if (!parsed) return;
      // Đang ở Demo mà URL trỏ tới một mục của landing (ví dụ Back về #cau-hoi): cuộn tới mục đó sau khi đổi view.
      if (parsed.section && viewRef.current === 'app') pendingSection.current = parsed.section;
      navigate(parsed.route);
    };
    window.addEventListener('popstate', onNav);
    window.addEventListener('hashchange', onNav);
    return () => {
      window.removeEventListener('popstate', onNav);
      window.removeEventListener('hashchange', onNav);
    };
  }, [navigate]);

  // Nhớ vị trí đang đọc trên landing để "Quay lại Trang giới thiệu" trả về đúng chỗ.
  // scrollRestoration = 'manual': ta tự cuộn khi đổi góc nhìn; nếu để 'auto', trình duyệt sẽ ghi đè
  // vị trí này khi bấm Back (nó nhớ vị trí 0 của mục lịch sử lúc vừa vào Demo).
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    const onScroll = () => {
      if (viewRef.current === 'landing') landingY.current = window.scrollY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // ---- cuộn + focus khi đổi góc nhìn / phân hệ ----
  const shown = useRef(null);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = { view, mode };
    const takeSection = () => {
      const id = pendingSection.current;
      pendingSection.current = null;
      return id && scrollToSection(id, false);
    };

    if (!before) {
      if (view === 'landing') takeSection();
      return; // lần tải đầu: không giật focus
    }
    if (before.view !== view) {
      if (view === 'app') window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      else if (!takeSection()) window.scrollTo({ top: landingY.current, left: 0, behavior: 'instant' });
      // Đưa focus tới vùng nội dung mới cho người dùng bàn phím / trình đọc màn hình.
      document.getElementById(view === 'app' ? 'app-main' : 'lp-main')?.focus({ preventScroll: true });
    } else if (before.mode !== mode) {
      scrollToTop(true); // Khách hàng ⇄ Cửa hàng: cuộn mượt lên đầu phân hệ mới
      document.getElementById('app-main')?.focus({ preventScroll: true });
    }
  }, [view, mode]);

  // Tiêu đề tab trình duyệt theo góc nhìn.
  useEffect(() => {
    document.title =
      view === 'app' ? `Demo ${mode === 'merchant' ? 'Cửa hàng (MyStore)' : 'Khách hàng'} · BlindBag – Ẩm thực giờ vàng` : LANDING_TITLE;
  }, [view, mode]);
}
