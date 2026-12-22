import { Bike, RotateCcw, ShieldAlert } from 'lucide-react';
import { TRUST_POINTS } from './landingContent.js';

const ICONS = { refund: RotateCcw, pickup: Bike, safety: ShieldAlert };

/** 3 điểm tạo niềm tin: hoàn tiền vào Ví, nhận tại quầy 0đ ship, dị ứng & an toàn thực phẩm. */
export default function TrustSection() {
  return (
    <section id="an-tam" className="band scroll-mt-20 py-16" aria-labelledby="lp-trust-title">
      <div className="container-app">
        <h2 id="lp-trust-title" className="text-[clamp(26px,3.4vw,40px)] font-extrabold leading-tight">Đặt túi bất ngờ, nhưng không bất an</h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {TRUST_POINTS.map(({ id, title, text }) => {
            const Icon = ICONS[id];
            return (
              <li key={id} className="rounded-3xl border border-line bg-surface p-6 shadow-card">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand-text"><Icon size={24} aria-hidden="true" /></span>
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-muted">{text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
