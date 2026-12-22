import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { preloadDemo } from '../../lazyDemo.js';
import { hashFor } from '../../utils/viewRoute.js';
import { readLandingConfig } from './landingConfig.js';

/**
 * Link mở ứng dụng web (cùng trang, không tải lại). `before` chạy ngay trước khi chuyển (vd: lưu tỉnh/thành đã chọn).
 * appUrl trong BLINDBAG_CONFIG khác rỗng → link ra ứng dụng host ở nơi khác.
 */
export default function AppLink({ route, before, className = '', children, ...rest }) {
  const { actions } = useBlindBagStore();
  const target = { view: 'app', mode: 'customer', ...route };
  const { appUrl = '', modeParam = 'hash', appNewTab = false } = readLandingConfig();
  if (appUrl) {
    const q = `?mode=${target.mode}${target.mode === 'customer' && target.tab ? `&tab=${target.tab}` : ''}`;
    const href = modeParam === 'query' ? `${appUrl.split('?')[0]}${q}` : `${appUrl.split('#')[0]}${hashFor(target)}`;
    return (
      <a href={href} className={className} onClick={() => before?.()} {...(appNewTab ? { target: '_blank', rel: 'noopener' } : {})} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <a
      href={hashFor(target)}
      className={className}
      // Sắp bấm → tải trước chunk ứng dụng để chuyển màn gần như tức thì.
      onPointerEnter={preloadDemo}
      onTouchStart={preloadDemo}
      onFocus={preloadDemo}
      onClick={(e) => {
        before?.();
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // mở tab mới: hash #app… tự mở đúng màn
        e.preventDefault();
        actions.navigate(target);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
