import { FlaskConical, RotateCcw, X } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { useNow } from '../../hooks/useClock.js';
import { formatClock, fromMinutes, toMinutes } from '../../utils/timeAndFormat.js';
import Container from './Container.jsx';

/**
 * Bảng kiểm thử thời gian cho dev/tester: đặt giờ mô phỏng, tua nhanh, nhảy tới "còn 10 phút hết giờ nhận"
 * của từng đơn, hoặc quay về giờ thực tế. Ẩn/hiện bằng nút đồng hồ trên thanh trên cùng.
 */
export default function TimeLab() {
  const { state, actions, toast } = useBlindBagStore();
  const now = useNow();
  const sim = state.time.mode === 'sim';
  const pending = state.orders.filter((o) => o.status === 'pending');

  const setSim = (sec, msg) => {
    actions.setSimTime(sec);
    toast(msg ?? `Giờ mô phỏng: ${formatClock(Math.max(0, sec))}`);
  };
  const backToRealTime = () => {
    actions.switchToRealTime();
    toast('Đã chuyển về giờ thực tế của thiết bị.');
  };
  const btn = 'min-h-[40px] rounded-lg border border-white/25 px-3 text-sm font-semibold hover:bg-white/10';

  return (
    <Container className="border-b-4 border-gold bg-slate-900 py-3 text-white" innerClassName="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <FlaskConical size={20} className="text-gold" aria-hidden="true" />
        <strong>Kiểm thử thời gian</strong>
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-lg font-bold tabular-nums">{formatClock(now)}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${sim ? 'bg-gold text-[#3b2300]' : 'bg-emerald-400 text-emerald-950'}`}>{sim ? 'Giờ mô phỏng' : 'Giờ thực tế'}</span>
        <span className="flex-1" />
        <button type="button" className={btn} onClick={backToRealTime} disabled={!sim}><RotateCcw size={14} className="mr-1 inline" aria-hidden="true" />Về giờ thực tế</button>
        <button type="button" className="grid h-10 w-10 place-items-center rounded-lg hover:bg-white/10" aria-label="Ẩn bảng kiểm thử thời gian" onClick={() => actions.setUi({ timeLabOpen: false })}><X size={20} /></button>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-xs font-semibold text-white/80">
          Đặt giờ mô phỏng
          <input type="time" className="min-h-[40px] rounded-lg border-0 bg-white px-2 text-base text-slate-900" value={fromMinutes(Math.floor(now / 60))} onChange={(e) => e.target.value && setSim(toMinutes(e.target.value) * 60)} />
        </label>
        {[[-15, '−15 phút'], [5, '+5 phút'], [15, '+15 phút'], [60, '+1 giờ']].map(([d, l]) => (
          <button key={l} type="button" className={btn} onClick={() => setSim(now + d * 60)}>{l}</button>
        ))}
        <button type="button" className={`${btn} border-gold text-gold`} onClick={() => { actions.startNewDay(); toast('Giả lập sang ngày mới: túi “Lặp lại mỗi ngày” đã về số lượng mặc định.'); }}>
          Sang ngày mới
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-white/80">Giả lập theo đơn đang chờ:</span>
        {pending.length === 0 && <span className="text-white/60">chưa có đơn nào — đặt một túi ở Khám phá để thử.</span>}
        {pending.map((o) => {
          const end = toMinutes(o.pickupTo) * 60;
          return (
            <span key={o.id} className="flex flex-wrap gap-1.5">
              <button type="button" className={`${btn} border-gold text-gold`} onClick={() => setSim(end - 10 * 60, `Giả lập: đơn ${o.id} còn 10 phút hết giờ nhận (kết thúc ${o.pickupTo}).`)}>
                {o.id}: còn 10 phút
              </button>
              <button type="button" className={btn} onClick={() => setSim(end + 60, `Giả lập: đơn ${o.id} đã quá giờ nhận 1 phút.`)}>quá giờ</button>
            </span>
          );
        })}
      </div>
      <p className="text-xs text-white/70">Chỉ dành cho kiểm thử: đồng hồ mô phỏng chạy theo thời gian thực từ mốc bạn đặt, không đổi giờ thiết bị. Mọi cảnh báo phát sinh đều là giả lập.</p>
    </Container>
  );
}
