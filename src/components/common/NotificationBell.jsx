import { Bell } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';

export default function NotificationBell() {
  const { state, openCenter } = useBlindBagStore();
  const unread = state.notices.filter((n) => !n.read).length;
  return (
    <button
      type="button"
      onClick={openCenter}
      aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
      title="Trung tâm thông báo"
      className="relative grid h-11 w-11 place-items-center rounded-xl border border-white/30 hover:bg-white/10"
    >
      <Bell size={20} aria-hidden="true" />
      {unread > 0 && (
        <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-[20px] place-items-center rounded-full bg-accent px-1 text-xs font-bold text-white" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>
      )}
    </button>
  );
}
