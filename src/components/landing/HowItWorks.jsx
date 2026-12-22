import { CreditCard, Search, Store } from 'lucide-react';
import AppLink from './AppLink.jsx';
import { STEPS } from './landingContent.js';

const ICONS = [Search, CreditCard, Store];

export default function HowItWorks() {
  return (
    <section id="cach-hoat-dong" className="band scroll-mt-20 py-16" aria-labelledby="lp-how-title">
      <div className="container-app">
        <p className="font-bold text-accent-text">Dành cho khách hàng</p>
        <h2 id="lp-how-title" className="mt-1 text-[clamp(26px,3.4vw,40px)] font-extrabold leading-tight">3 bước, từ lúc mở app tới lúc cầm túi</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ title, text }, i) => {
            const Icon = ICONS[i];
            return (
              <li key={title} className="relative rounded-3xl border border-line bg-surface p-6 shadow-card">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-brand text-lg font-extrabold text-white" aria-hidden="true">{i + 1}</span>
                  <Icon size={22} className="text-brand-text" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                <p className="mt-2 text-muted">{text}</p>
              </li>
            );
          })}
        </ol>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <AppLink route={{ tab: 'explore' }} className="btn-primary">Tìm túi gần tôi</AppLink>
          <a href="#an-tam" className="btn-secondary">Hoàn tiền & dị ứng: xem cam kết</a>
        </div>
      </div>
    </section>
  );
}
