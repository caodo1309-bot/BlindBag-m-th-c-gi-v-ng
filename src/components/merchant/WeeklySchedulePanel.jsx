import { CalendarDays } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { WEEKDAYS, WEEKDAY_FULL } from '../../data/mockData.js';
import { todayIndex } from '../../utils/timeAndFormat.js';

export default function WeeklySchedulePanel({ storeId }) {
  const { state, actions, toast } = useBlindBagStore();
  const schedule = state.schedules[storeId];
  const today = todayIndex();
  const activeDays = schedule.days.filter(Boolean).length;

  const toggle = (day) => {
    actions.toggleScheduleDay(storeId, day);
    toast(`${WEEKDAY_FULL[day]}: ${schedule.days[day] ? 'tắt' : 'bật'} tự động mở bán.`);
  };

  return (
    <section aria-labelledby="sch-title">
      <h2 id="sch-title" className="mb-3 flex items-center gap-2 text-xl font-bold"><CalendarDays size={22} aria-hidden="true" />Lịch bán định kỳ</h2>
      <div className="panel p-4">
        <div role="group" aria-label="Ngày tự động mở bán" className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map((d, i) => {
            const on = !!schedule.days[i];
            return (
              <button
                key={d}
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`${WEEKDAY_FULL[i]}${i === today ? ' (hôm nay)' : ''}`}
                onClick={() => toggle(i)}
                className={`grid min-h-[56px] place-items-center rounded-xl border py-1 font-bold leading-tight ${on ? 'border-brand bg-brand text-white' : 'border-line bg-surface2 text-muted'}`}
              >
                {d}
                {i === today && <small className="text-[11px] font-medium">hôm nay</small>}
              </button>
            );
          })}
        </div>
        <label className="mt-4 grid gap-1 text-[13px] font-semibold">
          Tự động mở bán lúc
          <input type="time" className="field" value={schedule.openTime} onChange={(e) => e.target.value && actions.setOpenTime(storeId, e.target.value)} />
        </label>
        <p className="mt-3 text-sm text-muted">
          {activeDays} ngày mỗi tuần tự mở bán lúc {schedule.openTime}.{' '}
          {schedule.days[today] ? 'Hôm nay có lịch bán.' : 'Hôm nay nghỉ — khách sẽ thấy “Nghỉ bán hôm nay” và không đặt được.'}
        </p>
      </div>
    </section>
  );
}
