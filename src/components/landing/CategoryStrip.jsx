import { CATEGORIES } from '../../data/mockData.js';
import BagArt from '../common/BagArt.jsx';
import { CLEARED_FILTERS } from '../../store/selectors.js';
import DemoLink from './DemoLink.jsx';

/** Dải danh mục: số túi lấy từ state chung; bấm → mở Demo · Khám phá đã lọc sẵn danh mục đó. */
export default function CategoryStrip({ live }) {
  const cats = CATEGORIES.filter((c) => c.id !== 'all');
  return (
    <section id="danh-muc" className="band scroll-mt-20 border-b border-line bg-surface py-6" aria-labelledby="lp-cat-title">
      <div className="container-app">
        <h2 id="lp-cat-title" className="sr-only">Danh mục túi giờ vàng</h2>
        <ul className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1 md:grid md:grid-cols-3 md:overflow-visible xl:grid-cols-6">
          {cats.map((c) => {
            const n = live.filter((x) => x.bag.category === c.id && x.status === 'available').reduce((s, x) => s + x.bag.qty, 0);
            return (
              <li key={c.id} className="min-w-[220px] md:min-w-0">
                <DemoLink
                  route={{ mode: 'customer', tab: 'explore', ...CLEARED_FILTERS, category: c.id }}
                  className={`cat-${c.id} flex min-h-[72px] items-center gap-3 rounded-2xl p-3 pr-4 text-slate-900 transition-transform hover:-translate-y-0.5`}
                >
                  <BagArt category={c.id} className="h-12 w-14 shrink-0" />
                  <span className="grid">
                    <strong className="leading-tight">{c.label}</strong>
                    <span className="text-sm text-slate-700">{n > 0 ? `${n} túi đang bán` : 'Tạm hết túi'} · xem trong Demo</span>
                  </span>
                </DemoLink>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
