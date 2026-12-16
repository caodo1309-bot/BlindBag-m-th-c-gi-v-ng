import { lazy, Suspense, useState } from 'react';
import { ArrowLeft, Clock, RotateCcw, Store, User, UserCog } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useNow } from '../../hooks/useClock.js';
import { formatClock } from '../../utils/timeAndFormat.js';
import NotificationBell from './NotificationBell.jsx';
import Container from './Container.jsx';
import Logo from './Logo.jsx';

// Chỉ tải khi mở lần đầu (chunk riêng).
const AccountSettingsModal = lazy(() => import('./AccountSettingsModal.jsx'));

function ModeSwitch() {
  const { state, actions } = useBlindBagStore();
  const mode = state.ui.mode;
  const unseen = Object.values(state.unseenOrders).reduce((a, b) => a + b, 0);
  // Cuộn mượt lên đầu + focus do useViewSync xử lý khi mode đổi.
  const setMode = (m) => actions.navigate({ mode: m });
  const item = (id, label, short, Icon, badge) => (
    <button
      type="button"
      aria-pressed={mode === id}
      onClick={() => setMode(id)}
      className={`relative flex min-h-[44px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-2 text-[15px] font-semibold sm:px-4 sm:text-base transition-colors md:flex-none ${mode === id ? 'bg-white text-[#0F766E]' : 'text-white/85 hover:text-white'}`}
    >
      <Icon size={18} aria-hidden="true" className="hidden sm:block" />
      <span className="hidden sm:inline">{label}</span>
      <span className="sm:hidden">{short}</span>
      {badge > 0 && (
        <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-accent px-1 text-xs font-bold text-white" aria-label={`${badge} đơn mới`}>{badge}</span>
      )}
    </button>
  );
  return (
    <div role="group" aria-label="Chế độ" className="flex flex-1 gap-1 rounded-full bg-white/10 p-1 md:flex-none">
      {item('customer', 'Khách hàng', 'Khách hàng', User, 0)}
      {item('merchant', 'Cửa hàng (MyStore)', 'MyStore', Store, mode === 'customer' ? unseen : 0)}
    </div>
  );
}

export default function Navbar() {
  const { state, actions, confirm, resetAll } = useBlindBagStore();
  const now = useNow();
  const sim = state.time.mode === 'sim';
  const labOpen = !!state.ui.timeLabOpen;
  const [accountOpen, setAccountOpen] = useState(false);

  const askReset = () =>
    confirm({
      title: 'Đặt lại dữ liệu mẫu?',
      body: 'Toàn bộ đơn hàng, số túi, khung giờ, lịch bán và mức hoa hồng đang lưu trên trình duyệt này sẽ bị xóa và thay bằng bộ dữ liệu gốc.',
      actions: [
        { label: 'Thôi', variant: 'ghost' },
        { label: 'Đặt lại', variant: 'danger', onClick: resetAll },
      ],
    });

  return (
    <Container as="header" className="header-safe-top no-select sticky top-0 z-40 bg-brand-deep pb-2.5 text-white" innerClassName="flex flex-wrap items-center gap-x-3 gap-y-2">
      <div className="mr-auto flex min-w-0 items-center gap-2 sm:gap-2.5">
        <a
          data-web-only
          href="#landing"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return; // mở tab mới vẫn được
            e.preventDefault();
            actions.navigate({ view: 'landing' });
          }}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/30 px-2 text-sm font-semibold hover:bg-white/10 lg:px-3"
          aria-label="Quay lại Trang giới thiệu"
          title="Quay lại Trang giới thiệu"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span className="hidden lg:inline">Trang giới thiệu</span>
        </a>
        <Logo />
        <span className="text-lg font-extrabold leading-tight">
          <span className="hidden 2xl:inline">BlindBag – Ẩm thực giờ vàng</span>
          <span className="hidden sm:inline 2xl:hidden">BlindBag</span>
          <span className="sm:hidden">BlindBag</span>
          <span className="ml-2 hidden rounded-md bg-white/15 px-1.5 py-0.5 align-middle text-xs font-bold sm:inline">Demo</span>
        </span>
      </div>
      {state.ui.mode === 'customer' && <div className="md:order-last"><NotificationBell /></div>}
      <button type="button" onClick={() => setAccountOpen(true)} className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-white/30 px-2.5 text-sm font-semibold hover:bg-white/10 md:order-last" aria-label="Cài đặt tài khoản & Bảo mật" title="Cài đặt tài khoản & Bảo mật">
        <UserCog size={18} aria-hidden="true" />
        <span className="hidden 2xl:inline">Tài khoản</span>
      </button>
      <button type="button" onClick={askReset} className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/30 px-3 text-sm font-semibold hover:bg-white/10 md:order-last" aria-label="Đặt lại dữ liệu mẫu" title="Đặt lại dữ liệu mẫu">
        <RotateCcw size={18} aria-hidden="true" />
        <span className="hidden 2xl:inline">Đặt lại dữ liệu mẫu</span>
        <span className="hidden sm:inline 2xl:hidden">Đặt lại</span>
      </button>
      <div className="flex w-full items-center gap-2 md:w-auto">
        <ModeSwitch />
        <button
          type="button"
          aria-expanded={labOpen}
          onClick={() => actions.toggleTimeLab()}
          title="Mở bảng kiểm thử thời gian (giờ mô phỏng, giả lập sắp hết giờ nhận)"
          className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-2.5 hover:bg-white/10 sm:gap-2 sm:px-3 ${labOpen ? 'border-gold bg-white/10' : 'border-white/30'}`}
        >
          <Clock size={18} aria-hidden="true" className="hidden sm:block" />
          <span className="sr-only">Đồng hồ {sim ? 'mô phỏng' : 'thực tế'}:</span>
          <strong className="text-lg tabular-nums">{formatClock(now).slice(0, 5)}</strong>
          <span className={`hidden rounded-md px-1.5 py-0.5 text-xs font-bold min-[400px]:inline ${sim ? 'bg-gold text-[#3b2300]' : 'bg-emerald-400 text-emerald-950'}`}>{sim ? 'Giả lập' : 'Thực'}</span>
          {/* Màn rất hẹp: thay nhãn bằng chấm màu để nút Khách hàng / MyStore không bị cắt chữ */}
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full min-[400px]:hidden ${sim ? 'bg-gold' : 'bg-emerald-400'}`} />
        </button>
      </div>
      {accountOpen && (
        <Suspense fallback={null}>
          <AccountSettingsModal onClose={() => setAccountOpen(false)} />
        </Suspense>
      )}
    </Container>
  );
}
