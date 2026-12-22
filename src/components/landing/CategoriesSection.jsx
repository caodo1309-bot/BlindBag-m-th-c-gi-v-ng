import { ArrowRight, Clock } from 'lucide-react';
import BagArt from '../common/BagArt.jsx';
import { CLEARED_FILTERS } from '../../store/selectors.js';
import { formatVnd } from '../../utils/timeAndFormat.js';
import AppLink from './AppLink.jsx';
import { FEATURED_CATEGORIES, SAMPLE_BAGS } from './landingContent.js';

const pct = (b) => Math.round((1 - b.price / b.original) * 100);

/** Lưới danh mục + thẻ túi mẫu (ghi rõ là ví dụ minh họa, nội dung thật thay đổi theo ngày). */
export default function CategoriesSection() {
  return (
    <section id="danh-muc" className="band scroll-mt-20 bg-surface py-16" aria-labelledby="lp-cat-title">
      <div className="container-app">
        <h2 id="lp-cat-title" className="text-[clamp(26px,3.4vw,40px)] font-extrabold leading-tight">Hôm nay có gì trong túi?</h2>
        <p className="mt-2 max-w-[65ch] text-muted">Mỗi túi là một bất ngờ: cửa hàng cho biết nhóm món và lưu ý dị ứng, còn món cụ thể <strong className="text-ink">thay đổi theo ngày</strong> tùy lượng còn lại.</p>

        <ul className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {FEATURED_CATEGORIES.map((c) => (
            <li key={c.id}>
              <AppLink
                route={{ tab: 'explore', ...CLEARED_FILTERS, category: c.id }}
                className={`cat-${c.id} group flex h-full min-h-[148px] flex-col justify-between rounded-2xl p-4 text-ink transition-transform hover:-translate-y-0.5`}
              >
                <BagArt category={c.id} className="h-14 w-16" />
                <span className="mt-3 grid gap-0.5">
                  <strong className="leading-tight">{c.label}</strong>
                  <span className="text-xs text-muted">{c.hint}</span>
                </span>
              </AppLink>
            </li>
          ))}
        </ul>

        <div className="mt-12 flex flex-wrap items-end justify-between gap-3">
          <h3 className="text-2xl font-extrabold">Túi giờ vàng mẫu</h3>
          <p className="rounded-full bg-accent-soft px-3 py-1 text-sm font-semibold text-accent-text">Ví dụ minh họa · túi thật cập nhật mỗi ngày trong app</p>
        </div>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {SAMPLE_BAGS.map((b) => (
            <li key={b.name} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-card">
              <div className={`cat-${b.category} relative aspect-[16/8]`}>
                <BagArt category={b.category} className="h-full w-full" />
                <span className="absolute left-3 top-3 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-white">Giảm {pct(b)}%</span>
              </div>
              <div className="flex flex-1 flex-col gap-1 p-4">
                <p className="font-bold">{b.name} <span className="font-medium text-muted">· {b.store}</span></p>
                <p className="text-sm text-muted">{b.items}</p>
                <p className="flex items-center gap-1.5 text-sm text-muted"><Clock size={14} aria-hidden="true" />Nhận {b.window}</p>
                <p className="mt-auto flex items-end gap-2 pt-2">
                  <b className="text-2xl font-extrabold text-accent-text">{formatVnd(b.price)}</b>
                  <s className="pb-1 text-sm text-muted">{formatVnd(b.original)}</s>
                </p>
              </div>
            </li>
          ))}
        </ul>
        <AppLink route={{ tab: 'explore', ...CLEARED_FILTERS }} className="btn-secondary mt-6">Xem túi đang bán gần bạn<ArrowRight size={18} aria-hidden="true" /></AppLink>
      </div>
    </section>
  );
}
