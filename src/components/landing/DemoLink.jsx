import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { preloadDemo } from '../../lazyDemo.js';
import { hashFor } from '../../utils/viewRoute.js';
import { readLandingConfig } from './landingContent.js';

/** Link sang Demo App. Mặc định: chuyển ngay trong trang (không tải lại). demoUrl khác rỗng: link ra ngoài. */
export default function DemoLink({ route, className = '', children, ...rest }) {
  const { actions } = useBlindBagStore();
  const target = { view: 'app', mode: 'customer', ...route };
  const { demoUrl = '', modeParam = 'hash', demoNewTab = false } = readLandingConfig();
  if (demoUrl) {
    const q = `?mode=${target.mode}${target.mode === 'customer' && target.tab ? `&tab=${target.tab}` : ''}`;
    const href = modeParam === 'query' ? `${demoUrl.split('?')[0]}${q}` : `${demoUrl.split('#')[0]}${hashFor(target)}`;
    return (
      <a href={href} className={className} {...(demoNewTab ? { target: '_blank', rel: 'noopener' } : {})} {...rest}>
        {children}
      </a>
    );
  }
  return (
    <a
      href={hashFor(target)}
      className={className}
      // Sắp bấm (rê chuột, chạm, focus bằng bàn phím) → tải trước chunk Demo để chuyển màn gần như tức thì.
      onPointerEnter={preloadDemo}
      onTouchStart={preloadDemo}
      onFocus={preloadDemo}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // mở tab mới: hash #app… tự mở đúng phân hệ
        e.preventDefault();
        actions.navigate(target);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}
