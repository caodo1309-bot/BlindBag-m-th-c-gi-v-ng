import { Clock } from 'lucide-react';
import { useBlindBagStore } from '../../hooks/useBlindBagStore.js';
import { CATEGORIES, PICKUP_WINDOWS, STATUS_FILTERS } from '../../data/mockData.js';
import Container from '../common/Container.jsx';

function ChipRow({ label, items, value, onChange, activeClass, icon }) {
  return (
    <div className="flex items-center gap-1">
    {icon}
    <div role="group" aria-label={label} className="no-scrollbar -mx-1 flex flex-1 items-center gap-2 overflow-x-auto px-1 py-1">
      {items.map((it) => (
        <button
          key={it.id}
          type="button"
          aria-pressed={value === it.id}
          onClick={() => onChange(it.id)}
          className={`chip ${value === it.id ? activeClass : 'hover:border-brand-text'}`}
        >
          {it.label}
        </button>
      ))}
    </div>
    </div>
  );
}

export default function FilterBar() {
  const { state, actions } = useBlindBagStore();
  const setUi = (patch) => actions.setUi(patch);
  return (
    <Container className="border-b border-line bg-surface py-3" innerClassName="grid gap-1.5">
      <ChipRow label="Danh mục" items={CATEGORIES} value={state.ui.category} onChange={(category) => setUi({ category })} activeClass="border-brand bg-brand text-white" />
      <ChipRow label="Trạng thái" items={STATUS_FILTERS} value={state.ui.status} onChange={(status) => setUi({ status })} activeClass="border-accent bg-accent text-white" />
      <ChipRow
        label="Khung giờ nhận túi"
        icon={<span className="flex shrink-0 items-center gap-1.5 pr-1 text-sm font-semibold text-muted"><Clock size={16} aria-hidden="true" /><span className="hidden sm:inline">Giờ nhận</span></span>}
        items={PICKUP_WINDOWS}
        value={state.ui.window ?? 'all'}
        onChange={(window) => setUi({ window })}
        activeClass="border-ink bg-ink text-bg"
      />
    </Container>
  );
}
